/*
 * CoachEditorBoard — shared Gambit Coach Portal board editor kit.
 *
 * Extracted from the Coach Portal "Puzzles" and "Studies" pages so both use one
 * shared implementation of the piece palettes, FEN feeder and board editing.
 * The host page owns the chess.js game + chessboard.js board and passes them
 * through the mount options.
 *
 * Usage:
 *   var editor = CoachEditorBoard.mount({
 *     initialActive: true,
 *     getGame: function () { return state.studyGame; },
 *     setGame: function (game, fen) { state.studyGame = game; },
 *     getBoard: function () { return state.studyBoard; },
 *     onChange: function (fen, meta) { ... },
 *     onSavePosition: function (fen) { ... },
 *     notify: showToast,
 *   });
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(root);
  } else {
    root.CoachEditorBoard = factory(root);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (globalObject) {
  'use strict';

  var PIECE_GLYPHS = {
    K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙',
    k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟'
  };

  var PIECE_NAMES = {
    K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn'
  };

  var WHITE_PIECES = ['K', 'Q', 'R', 'B', 'N', 'P'];
  var BLACK_PIECES = ['k', 'q', 'r', 'b', 'n', 'p'];

  var ICONS = {
    hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v2"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>'
  };

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resolveElement(target, root) {
    if (!target) return null;
    if (typeof target === 'string') return (root || document).querySelector(target);
    return target;
  }

  function buildPalette(kind) {
    var pieces = kind === 'black' ? BLACK_PIECES : WHITE_PIECES;
    var colorName = kind === 'black' ? 'Black' : 'White';
    var buttons = [
      '<button type="button" class="ceb-palette-btn ceb-tool-hand" data-ceb-tool="hand" title="Selection / Move Tool" aria-label="Selection / Move Tool">' + ICONS.hand + '</button>'
    ];

    pieces.forEach(function (code) {
      var label = colorName + ' ' + PIECE_NAMES[code.toUpperCase()];
      buttons.push(
        '<button type="button" class="ceb-palette-btn ceb-piece-btn ceb-' + kind + '-piece" data-ceb-piece="' + code + '" title="' + label + '" aria-label="' + label + '">' + PIECE_GLYPHS[code] + '</button>'
      );
    });

    buttons.push(
      '<button type="button" class="ceb-palette-btn ceb-tool-trash" data-ceb-tool="trash" title="Delete Piece" aria-label="Delete Piece">' + ICONS.trash + '</button>'
    );

    return '<div class="ceb-palette ceb-palette--' + kind + '" role="toolbar" aria-label="' + colorName + ' piece palette">' + buttons.join('') + '</div>';
  }

  function buildFenFeeder(options) {
    var saveLabel = options.saveButtonLabel || 'Save Pos';
    var saveTitle = options.saveButtonTitle || 'Save this edited position';
    return (
      '<div class="ceb-fen-bar">' +
        '<span class="ceb-fen-label">FEN:</span>' +
        '<input type="text" class="ceb-fen-input" id="fen-feeder-input" placeholder="Paste or edit FEN here..." spellcheck="false" autocomplete="off" aria-label="FEN">' +
        '<button type="button" class="ceb-icon-btn" data-ceb-action="copy" title="Copy FEN to clipboard" aria-label="Copy FEN to clipboard">' + ICONS.copy + '</button>' +
        '<button type="button" class="ceb-load-btn" data-ceb-action="load" title="Apply FEN to board">Load</button>' +
        '<button type="button" class="ceb-save-btn" data-ceb-action="save" title="' + escapeHtml(saveTitle) + '">' + escapeHtml(saveLabel) + '</button>' +
      '</div>'
    );
  }

  function mount(options) {
    options = options || {};
    var doc = options.document || (globalObject && globalObject.document);
    if (!doc) throw new Error('CoachEditorBoard.mount: document is not available');

    var scope = options.root || doc;
    var blackSlot = resolveElement(options.blackPalette || '[data-coach-editor-slot="black-palette"]', scope);
    var whiteSlot = resolveElement(options.whitePalette || '[data-coach-editor-slot="white-palette"]', scope);
    var fenSlot = resolveElement(options.fenFeeder || '[data-coach-editor-slot="fen-feeder"]', scope);
    var toggleTargets = [];

    if (options.toggleButton) {
      if (typeof options.toggleButton === 'string') {
        toggleTargets = Array.prototype.slice.call(doc.querySelectorAll(options.toggleButton));
      } else if (options.toggleButton.length != null) {
        toggleTargets = Array.prototype.slice.call(options.toggleButton);
      } else {
        toggleTargets = [options.toggleButton];
      }
    } else {
      toggleTargets = Array.prototype.slice.call(doc.querySelectorAll('[data-coach-editor-toggle]'));
    }

    var active = options.initialActive === true;
    var selectedPiece = null;
    var input = null;
    var saveButton = null;
    var cleanup = [];

    function notify(message, type) {
      if (typeof options.notify === 'function') options.notify(message, type || 'info');
    }

    function getGame() {
      return typeof options.getGame === 'function' ? options.getGame() : null;
    }

    function getBoard() {
      if (typeof options.getBoard === 'function') return options.getBoard();
      return options.board || null;
    }

    function getChessConstructor() {
      var Ctor = options.Chess || (globalObject && globalObject.Chess);
      return typeof Ctor === 'function' ? Ctor : null;
    }

    function setFenInput(fen) {
      if (input) input.value = fen == null ? '' : String(fen);
    }

    function getFenInput() {
      return input ? input.value : '';
    }

    function getCurrentFen() {
      var game = getGame();
      if (game && typeof game.fen === 'function') {
        try { return game.fen(); } catch (error) { /* fall through to the input value */ }
      }
      return getFenInput();
    }

    function updatePaletteSelection() {
      if (!doc || typeof doc.querySelectorAll !== 'function') return;
      var buttons = doc.querySelectorAll('.ceb-palette-btn');
      Array.prototype.forEach.call(buttons, function (button) {
        button.classList.remove('active-piece');
      });

      var target = null;
      if (selectedPiece === null) {
        target = '.ceb-palette-btn[data-ceb-tool="hand"]';
      } else if (selectedPiece === 'trash') {
        target = '.ceb-palette-btn[data-ceb-tool="trash"]';
      } else if (selectedPiece) {
        target = '.ceb-palette-btn[data-ceb-piece="' + String(selectedPiece).replace(/"/g, '\\"') + '"]';
      }

      if (!target) return;
      Array.prototype.forEach.call(doc.querySelectorAll(target), function (button) {
        if (button.closest && !button.closest('.ceb-palette')) return;
        button.classList.add('active-piece');
      });
    }

    function selectPiece(pieceCode) {
      selectedPiece = pieceCode || null;
      updatePaletteSelection();
      return selectedPiece;
    }

    function hasSelectedPiece() {
      return !!selectedPiece;
    }

    function getSelectedPiece() {
      return selectedPiece;
    }

    function setActive(nextActive) {
      active = !!nextActive;
      if (blackSlot) blackSlot.hidden = !active;
      if (whiteSlot) whiteSlot.hidden = !active;
      toggleTargets.forEach(function (button) {
        if (!button || !button.classList) return;
        button.classList.add('coach-editor-toggle');
        button.classList.toggle('is-active', active);
      });
      if (!active) selectPiece(null);
    }

    function toggle() {
      setActive(!active);
      if (active) {
        notify(options.activeMessage || 'Board Editor active: click/drag pieces to edit.', 'info');
      }
      return active;
    }

    function placePieceOnSquare(square) {
      if (!selectedPiece) return false;
      var game = getGame();
      if (!game || typeof game.fen !== 'function') return false;
      if (typeof square !== 'string' || !/^[a-h][1-8]$/.test(square)) return false;

      var fen = game.fen();
      var parts = fen.split(' ');
      var rows = parts[0].split('/');
      var fileIdx = square.charCodeAt(0) - 97;
      var rankIdx = 8 - parseInt(square[1], 10);
      if (!rows[rankIdx]) return false;

      var expanded = '';
      for (var i = 0; i < rows[rankIdx].length; i++) {
        var ch = rows[rankIdx][i];
        if (!isNaN(ch)) expanded += '1'.repeat(parseInt(ch, 10));
        else expanded += ch;
      }

      var cells = expanded.split('');
      cells[fileIdx] = selectedPiece === 'trash' ? '1' : selectedPiece;

      var compressed = '';
      var emptyCount = 0;
      for (var j = 0; j < cells.length; j++) {
        var cell = cells[j];
        if (cell === '1') {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            compressed += emptyCount;
            emptyCount = 0;
          }
          compressed += cell;
        }
      }
      if (emptyCount > 0) compressed += emptyCount;
      rows[rankIdx] = compressed;
      parts[0] = rows.join('/');

      var newFen = parts.join(' ');
      var ChessCtor = getChessConstructor();
      if (!ChessCtor) {
        notify('Chess library is not loaded!', 'error');
        return false;
      }

      var nextGame;
      try {
        nextGame = new ChessCtor(newFen);
      } catch (error) {
        notify('Invalid FEN string!', 'error');
        return false;
      }

      if (typeof options.setGame === 'function') options.setGame(nextGame, newFen);

      var board = getBoard();
      if (board && typeof board.position === 'function') board.position(newFen, false);

      setFenInput(newFen);
      if (typeof options.onChange === 'function') {
        options.onChange(newFen, { source: 'edit', game: nextGame, square: square });
      }
      return true;
    }

    function copyFen() {
      var fen = getFenInput();
      try {
        if (globalObject && globalObject.navigator && globalObject.navigator.clipboard) {
          var copyPromise = globalObject.navigator.clipboard.writeText(fen);
          if (copyPromise && typeof copyPromise.catch === 'function') copyPromise.catch(function () {});
        }
      } catch (error) {
        console.warn('Unable to copy FEN to clipboard', error);
      }
      notify('FEN copied to clipboard!', 'success');
    }

    function applyFenInput() {
      var fen = getFenInput().trim();
      var ChessCtor = getChessConstructor();
      if (!ChessCtor) {
        notify('Chess library is not loaded!', 'error');
        return false;
      }

      try {
        var nextGame = new ChessCtor(fen);
        if (typeof options.setGame === 'function') options.setGame(nextGame, fen);

        var board = getBoard();
        if (board && typeof board.position === 'function') board.position(fen, false);

        if (typeof options.onChange === 'function') {
          options.onChange(fen, { source: 'load', game: nextGame });
        }
        notify('Position loaded from FEN!', 'success');
        return true;
      } catch (error) {
        notify('Invalid FEN string!', 'error');
        return false;
      }
    }

    function savePosition() {
      if (typeof options.onSavePosition !== 'function') return undefined;
      return options.onSavePosition(getCurrentFen(), api);
    }

    function bind(target, type, handler) {
      if (!target) return;
      target.addEventListener(type, handler);
      cleanup.push(function () { target.removeEventListener(type, handler); });
    }

    if (blackSlot) {
      blackSlot.classList.add('coach-editor-slot');
      blackSlot.innerHTML = buildPalette('black');
    }
    if (whiteSlot) {
      whiteSlot.classList.add('coach-editor-slot');
      whiteSlot.innerHTML = buildPalette('white');
    }
    if (fenSlot) {
      fenSlot.classList.add('coach-editor-slot');
      fenSlot.innerHTML = buildFenFeeder(options);
      input = fenSlot.querySelector('.ceb-fen-input');
      saveButton = fenSlot.querySelector('[data-ceb-action="save"]');
    }

    function handlePaletteClick(event) {
      var button = event.target && event.target.closest ? event.target.closest('.ceb-palette-btn') : null;
      if (!button) return;
      if (button.hasAttribute('data-ceb-piece')) {
        selectPiece(button.getAttribute('data-ceb-piece'));
        return;
      }
      var tool = button.getAttribute('data-ceb-tool');
      selectPiece(tool === 'hand' ? null : tool);
    }

    function handleFenClick(event) {
      var button = event.target && event.target.closest ? event.target.closest('[data-ceb-action]') : null;
      if (!button) return;
      var action = button.getAttribute('data-ceb-action');
      if (action === 'copy') copyFen();
      else if (action === 'load') applyFenInput();
      else if (action === 'save') savePosition();
    }

    bind(blackSlot, 'click', handlePaletteClick);
    bind(whiteSlot, 'click', handlePaletteClick);
    bind(fenSlot, 'click', handleFenClick);

    toggleTargets.forEach(function (button) {
      bind(button, 'click', function () { toggle(); });
    });

    setActive(active);
    updatePaletteSelection();

    var api = {
      isActive: function () { return active; },
      setActive: setActive,
      toggle: toggle,
      hasSelectedPiece: hasSelectedPiece,
      getSelectedPiece: getSelectedPiece,
      selectPiece: selectPiece,
      handleSquareClick: placePieceOnSquare,
      setFenInput: setFenInput,
      getFenInput: getFenInput,
      getCurrentFen: getCurrentFen,
      copyFen: copyFen,
      applyFenInput: applyFenInput,
      savePosition: savePosition,
      destroy: function () {
        cleanup.splice(0).forEach(function (fn) { fn(); });
        toggleTargets.forEach(function (button) {
          if (button && button.classList) {
            button.classList.remove('coach-editor-toggle', 'is-active');
          }
        });
        if (blackSlot) blackSlot.innerHTML = '';
        if (whiteSlot) whiteSlot.innerHTML = '';
        if (fenSlot) fenSlot.innerHTML = '';
        [blackSlot, whiteSlot, fenSlot].forEach(function (slot) {
          if (slot && slot.classList) slot.classList.remove('coach-editor-slot');
        });
        selectedPiece = null;
        input = null;
        saveButton = null;
      },
      elements: {
        blackPalette: blackSlot,
        whitePalette: whiteSlot,
        fenFeeder: fenSlot,
        input: function () { return input; },
        saveButton: function () { return saveButton; },
        toggleButtons: toggleTargets.slice()
      }
    };

    return api;
  }

  return {
    mount: mount
  };
});
