/*
 * AcademyBoard — shared, framework-agnostic chess board kit.
 *
 * Wraps chessboard.js 1.0.x + chess.js 0.10.x (both loaded by the host page)
 * and adds the interaction layer used across Gambit Chess Academy portals:
 * drag & drop, click/tap to move, legal-move hints, highlight layers,
 * external coordinate labels, pawn promotion, responsive resizing and
 * piece-theme fallback.
 *
 * Usage:
 *   var board = AcademyBoard.mount('board', {
 *     position: 'start',
 *     game: function () { return game; },
 *     onMove: function (from, to, promotion, game) { ... },
 *   });
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.AcademyBoard = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var globalScope = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this);

  var HIGHLIGHT_CLASSES = [
    'highlight-selected',
    'highlight-hint',
    'highlight-engine-move',
    'highlight-piece-hint',
    'highlight-move',
    'highlight-best',
    'highlight-blunder',
    'highlight-last-move',
  ];

  var DEFAULT_PIECE_THEME =
    'https://cdn.jsdelivr.net/gh/oakmac/chessboardjs@master/website/img/chesspieces/wikipedia/{piece}.png';
  var FALLBACK_PIECE_BASE =
    'https://raw.githubusercontent.com/oakmac/chessboardjs/master/website/img/chesspieces/wikipedia/';

  var DEFAULTS = {
    position: 'start',
    orientation: 'white',
    draggable: true,
    showNotation: false,
    pieceTheme: DEFAULT_PIECE_THEME,
    fallbackPieceTheme: FALLBACK_PIECE_BASE,
    interactive: true,

    // Game access: a Chess instance or a function returning the current one.
    game: null,

    // Interaction guards.
    canInteract: null, // function (game) -> boolean
    canDrag: null, // function (source, piece, game) -> boolean
    canSelect: null, // function (square, piece, game) -> boolean

    // Move + selection callbacks.
    onMove: null, // function (from, to, promotion, game, context) -> 'snapback' | void
    onSelectionChange: null, // function (square | null)
    onPromotionCancel: null,
    syncPositionAfterMove: true,
    syncOnSnapEnd: true,
    syncPositionOnPromotionCancel: true,
    reselectOnFailedMove: false,
    clearSelectionOnFlip: false,
    touch: true,

    // Highlight configuration.
    selectionHighlightClasses: ['highlight-selected', 'highlight-hint'],

    // External rank/file label elements (e.g. '#rank-labels').
    coordinates: null, // { rank: selector, file: selector }

    // Promotion modal: selector string, 'auto', or false to disable.
    promotionModal: 'auto',
    promotionChoiceSelector: '.promo-choice-btn',
    promotionPieceAttribute: 'data-piece',
    bindPromotionChoices: true,

    // Responsive behaviour.
    autoResize: true,
    resizeDelay: 150,
    initialResizeDelays: [60, 150, 300],
  };

  function assign(target) {
    for (var i = 1; i < arguments.length; i += 1) {
      var source = arguments[i];
      if (!source) continue;
      Object.keys(source).forEach(function (key) {
        target[key] = source[key];
      });
    }
    return target;
  }

  function getJQuery() {
    return globalScope.jQuery || globalScope.$;
  }

  function outputCoordinateLabels(rankSelector, fileSelector, orientation) {
    var $ = getJQuery();
    if (!$ || !rankSelector || !fileSelector) return;
    var black = orientation === 'black';
    var ranks = black
      ? '<span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span>'
      : '<span>8</span><span>7</span><span>6</span><span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>';
    var files = black
      ? '<span>h</span><span>g</span><span>f</span><span>e</span><span>d</span><span>c</span><span>b</span><span>a</span>'
      : '<span>a</span><span>b</span><span>c</span><span>d</span><span>e</span><span>f</span><span>g</span><span>h</span>';
    $(rankSelector).html(ranks);
    $(fileSelector).html(files);
  }

  function AcademyBoard(elementOrSelector, options) {
    if (!(this instanceof AcademyBoard)) return new AcademyBoard(elementOrSelector, options);

    var $ = getJQuery();
    if (!$) throw new Error('AcademyBoard requires jQuery to be loaded before it.');
    if (!globalScope.Chessboard) throw new Error('AcademyBoard requires chessboard.js to be loaded before it.');

    this.options = assign({}, DEFAULTS, options || {});
    this.$el = typeof elementOrSelector === 'string' ? $('#' + elementOrSelector) : $(elementOrSelector).first();
    this.el = this.$el[0];
    if (!this.el) throw new Error('AcademyBoard: board container not found (' + elementOrSelector + ').');

    this.selectedSquare = null;
    this.pendingPromotion = null;
    this._baseHighlights = {};
    this._lastDropTime = 0;
    this._lastTapHandledTime = 0;
    this._lastTapWasTouch = false;
    this._destroyed = false;
    this._windowResizeHandler = null;
    this._resizeObserver = null;
    this._resizeTimer = null;
    this._initialResizeTimers = [];

    this._bindPromotionModal();

    var self = this;
    this.board = globalScope.Chessboard(this.el, {
      position: this.options.position,
      orientation: this.options.orientation,
      draggable: this.options.draggable,
      showNotation: this.options.showNotation,
      pieceTheme: this.options.pieceTheme,
      onDragStart: function (source, piece) {
        return self.handleDragStart(source, piece);
      },
      onDrop: function (source, target) {
        return self.handleDrop(source, target);
      },
      onSnapEnd: function () {
        if (self.options.syncOnSnapEnd) self.syncPosition();
        self.reapplyHighlights();
      },
      onSnapbackEnd: function () {
        self.reapplyHighlights();
      },
    });

    this._bindPieceFallback();
    if (this.options.interactive) this._bindSquareInteraction();
    this._bindResize();
    this.renderCoordinates();
    this._scheduleInitialResize();
  }

  AcademyBoard.mount = function (elementOrSelector, options) {
    return new AcademyBoard(elementOrSelector, options);
  };

  AcademyBoard.renderCoordinates = outputCoordinateLabels;
  AcademyBoard.HIGHLIGHT_CLASSES = HIGHLIGHT_CLASSES;
  AcademyBoard.DEFAULT_PIECE_THEME = DEFAULT_PIECE_THEME;
  AcademyBoard.FALLBACK_PIECE_BASE = FALLBACK_PIECE_BASE;

  var proto = AcademyBoard.prototype;

  // ---------------------------------------------------------------------------
  // Board proxy methods (match chessboard.js names used by existing pages)
  // ---------------------------------------------------------------------------

  proto.position = function (fen, animate) {
    if (arguments.length === 0) return this.board.position();
    var result = this.board.position(fen, animate);
    return result === undefined ? this : result;
  };

  proto.orientation = function (orientation) {
    if (arguments.length === 0 || orientation === undefined) return this.board.orientation();
    this.board.orientation(orientation);
    this.renderCoordinates(orientation);
    return orientation;
  };

  proto.flip = function () {
    var newOrientation = this.board.flip();
    if (!newOrientation) newOrientation = this.board.orientation();
    this.renderCoordinates(newOrientation);
    if (this.options.clearSelectionOnFlip) this.clearSelection();
    return newOrientation;
  };

  proto.resize = function () {
    if (this.board && typeof this.board.resize === 'function') this.board.resize();
    this.reapplyHighlights();
    return this;
  };

  proto.renderCoordinates = function (orientation) {
    var coords = this.options.coordinates;
    if (!coords || !coords.rank || !coords.file) return;
    var current = orientation || (this.board && this.board.orientation ? this.board.orientation() : this.options.orientation);
    outputCoordinateLabels(coords.rank, coords.file, current);
  };

  proto.getGame = function () {
    var gameOption = this.options.game;
    var game = typeof gameOption === 'function' ? gameOption() : gameOption;
    return game || null;
  };

  proto.syncPosition = function () {
    var game = this.getGame();
    if (!game || typeof game.fen !== 'function' || !this.board) return;
    this.board.position(game.fen(), false);
  };

  // ---------------------------------------------------------------------------
  // Highlight management
  // ---------------------------------------------------------------------------

  proto.highlightSquare = function (square, className) {
    if (!square || !className) return;
    this.$el.find('.square-' + square).addClass(className);
  };

  proto.removeHighlightClass = function (className) {
    if (!className) return;
    this.$el.find('.square-55d63').removeClass(className);
  };

  proto.clearHighlights = function (classes) {
    var list = classes || HIGHLIGHT_CLASSES;
    var $squares = this.$el.find('.square-55d63');
    for (var i = 0; i < list.length; i += 1) $squares.removeClass(list[i]);
    if (!classes) this._baseHighlights = {};
  };

  proto.setBaseHighlights = function (className, squares) {
    this.removeHighlightClass(className);
    if (!squares || squares.length === 0) {
      delete this._baseHighlights[className];
      return;
    }
    this._baseHighlights[className] = squares.slice();
    var self = this;
    squares.forEach(function (square) {
      self.highlightSquare(square, className);
    });
  };

  proto.clearBaseHighlights = function (className) {
    if (className) {
      delete this._baseHighlights[className];
      this.removeHighlightClass(className);
      return;
    }
    var self = this;
    Object.keys(this._baseHighlights).forEach(function (cls) {
      self.removeHighlightClass(cls);
    });
    this._baseHighlights = {};
  };

  proto.applyBaseHighlights = function () {
    var self = this;
    Object.keys(this._baseHighlights).forEach(function (className) {
      self._baseHighlights[className].forEach(function (square) {
        self.highlightSquare(square, className);
      });
    });
  };

  proto._clearSelectionHighlights = function () {
    var classes = this.options.selectionHighlightClasses || ['highlight-selected', 'highlight-hint'];
    this.clearHighlights(classes);
  };

  proto.selectSquare = function (square) {
    var game = this.getGame();
    this._clearSelectionHighlights();
    this.selectedSquare = square;
    this.highlightSquare(square, 'highlight-selected');
    if (game && typeof game.moves === 'function') {
      game.moves({ square: square, verbose: true }).forEach(function (move) {
        this.highlightSquare(move.to, 'highlight-hint');
      }, this);
    }
    this.applyBaseHighlights();
    if (typeof this.options.onSelectionChange === 'function') this.options.onSelectionChange(square);
  };

  proto.clearSelection = function () {
    this._clearSelectionHighlights();
    this.selectedSquare = null;
    this.applyBaseHighlights();
    if (typeof this.options.onSelectionChange === 'function') this.options.onSelectionChange(null);
  };

  proto.reapplyHighlights = function () {
    this.applyBaseHighlights();
    if (!this.selectedSquare) return;
    var game = this.getGame();
    this.highlightSquare(this.selectedSquare, 'highlight-selected');
    if (game && typeof game.moves === 'function') {
      game.moves({ square: this.selectedSquare, verbose: true }).forEach(function (move) {
        this.highlightSquare(move.to, 'highlight-hint');
      }, this);
    }
  };

  // ---------------------------------------------------------------------------
  // Move + promotion handling
  // ---------------------------------------------------------------------------

  proto.findLegalMove = function (from, to) {
    var game = this.getGame();
    if (!game || typeof game.moves !== 'function') return null;
    var moves = game.moves({ square: from, verbose: true }) || [];
    for (var i = 0; i < moves.length; i += 1) {
      if (moves[i].to === to) return moves[i];
    }
    return null;
  };

  proto.isPromotionMove = function (move) {
    return !!(move && move.flags && (move.flags.indexOf('p') !== -1 || move.flags.indexOf('cp') !== -1));
  };

  proto.executeMove = function (from, to, promotion, context) {
    var game = this.getGame();
    if (!game) return 'snapback';
    var result;
    if (typeof this.options.onMove === 'function') {
      result = this.options.onMove(from, to, promotion, game, context || {});
    }
    if (result !== 'snapback' && this.options.syncPositionAfterMove) {
      this.syncPosition();
      this.reapplyHighlights();
    }
    return result;
  };

  proto.openPromotion = function (from, to, context) {
    this.pendingPromotion = { from: from, to: to, fromDrag: !!(context && context.fromDrag) };
    this._showPromotionModal();
  };

  proto.choosePromotion = function (piece) {
    if (!this.pendingPromotion) {
      this._hidePromotionModal();
      return undefined;
    }
    var pending = this.pendingPromotion;
    this.pendingPromotion = null;
    this._hidePromotionModal();
    return this.executeMove(pending.from, pending.to, piece, { fromDrag: pending.fromDrag });
  };

  proto.cancelPromotion = function () {
    this.pendingPromotion = null;
    this._hidePromotionModal();
    if (typeof this.options.onPromotionCancel === 'function') this.options.onPromotionCancel(this);
    if (this.options.syncPositionOnPromotionCancel) this.syncPosition();
    this.reapplyHighlights();
  };

  proto._resolvePromotionModal = function () {
    var $ = getJQuery();
    var option = this.options.promotionModal;
    if (option === false) return null;
    if (option && option !== 'auto') {
      var existing = $(option).first();
      if (existing.length) return existing;
    }
    if (!this._autoModal) {
      var markup =
        '<div class="academy-board-promotion-backdrop" data-academy-board-promotion>' +
          '<div class="academy-board-promotion-dialog" role="dialog" aria-modal="true" aria-label="Pawn Promotion">' +
            '<p class="academy-board-promotion-title">Pawn Promotion</p>' +
            '<div class="academy-board-promotion-choices">' +
              '<button type="button" class="academy-board-promotion-choice" data-piece="q"><span>♕</span><small>Queen</small></button>' +
              '<button type="button" class="academy-board-promotion-choice" data-piece="n"><span>♘</span><small>Knight</small></button>' +
              '<button type="button" class="academy-board-promotion-choice" data-piece="r"><span>♖</span><small>Rook</small></button>' +
              '<button type="button" class="academy-board-promotion-choice" data-piece="b"><span>♗</span><small>Bishop</small></button>' +
            '</div>' +
            '<button type="button" class="academy-board-promotion-cancel">Cancel</button>' +
          '</div>' +
        '</div>';
      this._autoModal = $(markup).appendTo(document.body);
      var self = this;
      this._autoModal.on('click', '.academy-board-promotion-choice', function () {
        self.choosePromotion($(this).attr('data-piece'));
      });
      this._autoModal.on('click', '.academy-board-promotion-cancel', function () {
        self.cancelPromotion();
      });
      this._autoModal.on('click', function (event) {
        if (event.target === self._autoModal[0]) self.cancelPromotion();
      });
    }
    return this._autoModal;
  };

  proto._bindPromotionModal = function () {
    if (this.options.interactive === false) return;
    if (this.options.promotionModal === false) return;
    if (!this.options.bindPromotionChoices) return;
    var self = this;
    var $ = getJQuery();
    var selector = this.options.promotionModal;
    if (selector && selector !== 'auto') {
      var $modal = $(selector).first();
      if ($modal.length && !$modal.data('academy-board-promotion-bound')) {
        $modal.data('academy-board-promotion-bound', true);
        var pieceAttr = this.options.promotionPieceAttribute;
        $modal.on('click', this.options.promotionChoiceSelector, function () {
          var piece = $(this).attr(pieceAttr) || 'q';
          // The instance that is currently promoting handles the choice.
          var owner = $modal.data('academy-board-promotion-owner');
          if (owner) owner.choosePromotion(piece);
          else if (self.pendingPromotion) self.choosePromotion(piece);
        });
      }
    }
  };

  proto._showPromotionModal = function () {
    var $modal = this._resolvePromotionModal();
    if (!$modal) return;
    this._activePromotionModal = $modal;
    $modal.data('academy-board-promotion-owner', this);
    $modal.removeClass('hidden').css('display', 'flex');
  };

  proto._hidePromotionModal = function () {
    var $modal = this._activePromotionModal || (this.options.promotionModal && this.options.promotionModal !== 'auto'
      ? getJQuery()(this.options.promotionModal).first()
      : this._autoModal);
    if (!$modal || !$modal.length) return;
    $modal.addClass('hidden').css('display', 'none');
    if ($modal.data('academy-board-promotion-owner') === this) {
      $modal.removeData('academy-board-promotion-owner');
    }
  };

  // ---------------------------------------------------------------------------
  // Interaction handlers
  // ---------------------------------------------------------------------------

  proto._canInteract = function (game) {
    if (typeof this.options.canInteract === 'function') return !!this.options.canInteract(game);
    return true;
  };

  proto._canSelectSquare = function (square, piece, game) {
    if (typeof this.options.canSelect === 'function') return !!this.options.canSelect(square, piece, game);
    return !!(piece && game && piece.color === game.turn());
  };

  proto.handleDragStart = function (source, piece) {
    var game = this.getGame();
    if (!game || !this._canInteract(game)) return false;
    if (typeof this.options.canDrag === 'function') {
      return this.options.canDrag(source, piece, game) !== false;
    }
    var pieceOnSquare = game.get(source);
    return !!(pieceOnSquare && pieceOnSquare.color === game.turn());
  };

  proto.handleDrop = function (source, target) {
    var game = this.getGame();
    this._lastDropTime = Date.now();
    if (!game) return 'snapback';

    if (source === target || target === 'offboard') {
      this.handleSquareTap(source);
      return 'snapback';
    }
    if (!this._canInteract(game)) return 'snapback';

    var move = this.findLegalMove(source, target);
    if (!move) {
      this.clearSelection();
      return 'snapback';
    }

    if (this.isPromotionMove(move)) {
      this.clearSelection();
      this.openPromotion(source, target, { fromDrag: true });
      return 'snapback';
    }

    this.clearSelection();
    var result = this.executeMove(source, target, null, { fromDrag: true });
    return result === 'snapback' ? 'snapback' : undefined;
  };

  proto.handleSquareTap = function (square) {
    var game = this.getGame();
    if (!game || !this._canInteract(game)) return;
    var piece = game.get(square);

    if (!this.selectedSquare) {
      if (piece && this._canSelectSquare(square, piece, game)) this.selectSquare(square);
      return;
    }
    if (this.selectedSquare === square) {
      this.clearSelection();
      return;
    }
    if (piece && this._canSelectSquare(square, piece, game)) {
      this.selectSquare(square);
      return;
    }

    var move = this.findLegalMove(this.selectedSquare, square);
    if (move) {
      var from = this.selectedSquare;
      this.clearSelection();
      if (this.isPromotionMove(move)) {
        this.openPromotion(from, square, { fromDrag: false });
      } else {
        var result = this.executeMove(from, square, null, { fromDrag: false });
        if (result === 'snapback' && this.options.reselectOnFailedMove && piece && this._canSelectSquare(square, piece, game)) {
          this.selectSquare(square);
        }
      }
    } else {
      this.clearSelection();
    }
  };

  proto._bindSquareInteraction = function () {
    if (this.options.interactive === false) return;
    var $ = getJQuery();
    var self = this;
    var $el = this.$el;

    $el.on('click.academyBoard', '.square-55d63, [data-square]', function (event) {
      var now = Date.now();
      if (self._lastTapWasTouch && now - self._lastTapHandledTime < 450) return;
      if (!self._lastTapWasTouch && now - self._lastTapHandledTime < 80) return;
      if (now - self._lastDropTime < 140) return;
      var square = $(this).attr('data-square') || $(event.target).closest('.square-55d63').attr('data-square');
      if (square) self.handleSquareTap(square);
    });

    if (!this.options.touch) return;

    var touchStartX = 0;
    var touchStartY = 0;
    var touchStartTime = 0;

    $el.on('touchstart.academyBoard', function (event) {
      var touch = event.originalEvent && event.originalEvent.touches && event.originalEvent.touches[0];
      if (!touch) return;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
      touchStartTime = Date.now();
    });

    $el.on('touchend.academyBoard', function (event) {
      var touch = event.originalEvent && event.originalEvent.changedTouches && event.originalEvent.changedTouches[0];
      if (!touch) return;
      var distance = Math.hypot(touch.clientX - touchStartX, touch.clientY - touchStartY);
      var duration = Date.now() - touchStartTime;
      if (distance >= 12 || duration >= 400) return;
      var element = document.elementFromPoint(touch.clientX, touch.clientY);
      if (!element) return;
      var $square = $(element).closest('.square-55d63');
      if (!$square.length) return;
      var square = $square.attr('data-square');
      if (!square) return;
      self._lastTapHandledTime = Date.now();
      self._lastTapWasTouch = true;
      self.handleSquareTap(square);
    });
  };

  // ---------------------------------------------------------------------------
  // Piece fallback + responsive resizing
  // ---------------------------------------------------------------------------

  proto._bindPieceFallback = function () {
    if (!this.options.fallbackPieceTheme) return;
    var $ = getJQuery();
    var fallback = this.options.fallbackPieceTheme;
    this.$el.on('error.academyBoard', 'img', function () {
      var src = $(this).attr('src');
      if (!src || $(this).data('academy-board-fallback-tried')) return;
      $(this).data('academy-board-fallback-tried', true);
      var piece = src.substring(src.lastIndexOf('/') + 1);
      $(this).attr('src', fallback + piece);
    });
  };

  proto._bindResize = function () {
    if (!this.options.autoResize) return;
    var $ = getJQuery();
    var self = this;
    var scheduleResize = function () {
      clearTimeout(self._resizeTimer);
      self._resizeTimer = setTimeout(function () {
        if (!self._destroyed) self.resize();
      }, self.options.resizeDelay);
    };

    $(window).on('resize.academyBoard orientationchange.academyBoard', scheduleResize);
    this._windowResizeHandler = scheduleResize;

    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(scheduleResize);
      this._resizeObserver.observe(this.el);
    }
  };

  proto._scheduleInitialResize = function () {
    if (!this.options.autoResize) return;
    var self = this;
    (this.options.initialResizeDelays || []).forEach(function (delay) {
      var timer = setTimeout(function () {
        if (!self._destroyed) self.resize();
      }, delay);
      self._initialResizeTimers.push(timer);
    });
  };

  proto.destroy = function () {
    if (this._destroyed) return;
    this._destroyed = true;
    clearTimeout(this._resizeTimer);
    this._initialResizeTimers.forEach(clearTimeout);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    if (this._windowResizeHandler) {
      var $ = getJQuery();
      $(window).off('resize.academyBoard orientationchange.academyBoard', this._windowResizeHandler);
    }
    this.$el.off('.academyBoard');
    if (this._autoModal) this._autoModal.remove();
    this._baseHighlights = {};
    this.selectedSquare = null;
    this.pendingPromotion = null;
    this.board = null;
  };

  return AcademyBoard;
});
