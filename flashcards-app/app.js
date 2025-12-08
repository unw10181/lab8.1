// ============================================================================
// FLASHCARDS APP - Complete Implementation
// ============================================================================

// State Management
// app.js - Flashcards App (works with the HTML provided)
class FlashcardsApp {
  constructor() {
    // State
    this.decks = JSON.parse(localStorage.getItem('decks')) || this.getDefaultDecks();
    this.currentDeckId = null;
    this.studyDeck = null; // cards used during study (shallow copy)
    this.currentCardIndex = 0;
    this.isFlipped = false;
    this.editingCardId = null;

    // bound keyboard handler reference (so we can add/remove safely)
    this._boundKeyboardHandler = this._handleStudyKeyboard.bind(this);

    // DOM refs
    this._q = (sel) => document.querySelector(sel);
    this._qa = (sel) => document.querySelectorAll(sel);

    this.elements = {
      // header / sidebar
      newDeckBtn: document.getElementById('newDeckBtn'),
      decksList: document.getElementById('decks'),
      emptyDecksState: document.getElementById('emptyDecksState'),

      // main
      deckTitle: document.getElementById('deckTitle'),
      deckDescription: document.getElementById('deckDescription'),
      searchInput: document.getElementById('searchInput'),
      shuffleBtn: document.getElementById('shuffleBtn'),
      newCardBtn: document.getElementById('newCardBtn'),
      emptyMainState: document.getElementById('emptyMainState'),

      // card area
      card: document.getElementById('card'),
      cardInner: document.querySelector('.card-inner'),
      cardFront: document.querySelector('.card-front'),
      cardBack: document.querySelector('.card-back'),
      cardProgress: document.getElementById('cardProgress'),

      // controls
      prevBtn: document.getElementById('prevBtn'),
      flipBtn: document.getElementById('flipBtn'),
      nextBtn: document.getElementById('nextBtn'),

      // modal
      cardModal: document.getElementById('cardModal'),
      modalOverlay: document.querySelector('.modal-overlay'),
      modalTitle: document.getElementById('modalTitle'),
      cardForm: document.getElementById('cardForm'),
      cardFrontInput: document.getElementById('cardFront'),
      cardBackInput: document.getElementById('cardBack'),
      closeModalBtn: document.getElementById('closeModalBtn'),
      cancelCardBtn: document.getElementById('cancelCardBtn'),
      formErrors: document.getElementById('formErrors'),

      // actions menu
      cardActionsMenu: document.getElementById('cardActionsMenu'),

      // notifications for screen readers
      notifications: document.getElementById('notifications'),
    };

    // initialize app
    this._init();
  }

  getDefaultDecks() {
    return [
      {
        id: 'deck-1',
        name: 'Spanish Basics',
        cards: [
          { id: 'card-1', front: 'Hello', back: 'Hola' },
          { id: 'card-2', front: 'Goodbye', back: 'Adiós' },
          { id: 'card-3', front: 'Thank you', back: 'Gracias' },
        ],
      },
      {
        id: 'deck-2',
        name: 'Biology 101',
        cards: [
          { id: 'card-4', front: 'Photosynthesis', back: 'Plants convert light to chemical energy' },
          { id: 'card-5', front: 'Powerhouse of the cell', back: 'Mitochondria' },
        ],
      },
    ];
  }

  /**************************
   * Initialization & events
   **************************/
  _init() {
    this._attachStaticListeners();
    this.renderDecks();
    this.updateEmptyStates();
    this.displayCard(); // show initial empty state
  }

  _attachStaticListeners() {
    // Sidebar deck selection (delegated)
    this.elements.decksList.addEventListener('click', (e) => this._handleDeckClick(e));

    // Modal open/close and form
    this.elements.newCardBtn.addEventListener('click', () => this.openCardModal());
    this.elements.closeModalBtn.addEventListener('click', () => this.closeCardModal());
    this.elements.cancelCardBtn.addEventListener('click', () => this.closeCardModal());
    if (this.elements.modalOverlay) this.elements.modalOverlay.addEventListener('click', () => this.closeCardModal());
    this.elements.cardForm.addEventListener('submit', (e) => this.handleCardSubmit(e));

    // Controls
    this.elements.flipBtn.addEventListener('click', () => this.toggleFlip());
    this.elements.prevBtn.addEventListener('click', () => this.previousCard());
    this.elements.nextBtn.addEventListener('click', () => this.nextCard());
    this.elements.shuffleBtn.addEventListener('click', () => this.shuffleCards());

    // Card context menu & click
    this.elements.card.addEventListener('contextmenu', (e) => this.showActionsMenu(e));
    this.elements.card.addEventListener('click', (e) => this._cardClickHandler(e));

    // Actions menu
    this.elements.cardActionsMenu.addEventListener('click', (e) => this.handleMenuAction(e));

    // Close actions menu on document click
    document.addEventListener('click', (e) => this.handleDocumentClick(e));
  }

  /**************************
   * Deck rendering & selection
   **************************/
  renderDecks() {
    const container = this.elements.decksList;
    container.innerHTML = '';

    this.decks.forEach((deck) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'option');
      li.dataset.deckId = deck.id;
      li.textContent = `${deck.name} (${deck.cards.length})`;
      if (this.currentDeckId === deck.id) {
        li.classList.add('active');
        li.setAttribute('aria-selected', 'true');
      } else {
        li.setAttribute('aria-selected', 'false');
      }
      container.appendChild(li);
    });

    this.updateEmptyStates();
    this.announceToScreenReader(`${this.decks.length} deck${this.decks.length !== 1 ? 's' : ''} available`);
  }

  _handleDeckClick(e) {
    const li = e.target.closest('li');
    if (!li) return;
    const deckId = li.dataset.deckId;
    if (!deckId) return;
    this.selectDeck(deckId);
  }

  selectDeck(deckId) {
    // avoid reselecting same deck
    if (this.currentDeckId === deckId) return;

    this.currentDeckId = deckId;
    this.renderDecks();
    this.enterStudyMode(deckId);
  }

  getCurrentDeck() {
    return this.decks.find((d) => d.id === this.currentDeckId) || null;
  }

  /**************************
   * Study mode / navigation
   **************************/
  enterStudyMode(deckId) {
    const deck = this.decks.find((d) => d.id === deckId);
    if (!deck || !deck.cards || deck.cards.length === 0) {
      this.announceToScreenReader('Cannot start studying: deck not found or is empty', 'assertive');
      return;
    }

    this.studyDeck = JSON.parse(JSON.stringify(deck.cards)); // shallow copy to avoid mutation
    this.currentCardIndex = 0;
    this.isFlipped = false;

    // UI updates
    this.displayCard();
    this.updateEmptyStates();

    // Add keyboard listener (prevent duplicates)
    this.addKeyboardListener();

    this.announceToScreenReader(`Entered study mode for ${deck.name}. ${deck.cards.length} card${deck.cards.length !== 1 ? 's' : ''} available.`);
    console.log(`Entered study mode: ${deck.name}`);
  }

  exitStudyMode() {
    if (!this.studyDeck) return;
    this.studyDeck = null;
    this.currentCardIndex = 0;
    this.isFlipped = false;
    this.removeKeyboardListener();
    this.displayCard();
    this.updateEmptyStates();
    this.announceToScreenReader('Exited study mode');
  }

  previousCard() {
    if (!this.studyDeck || this.studyDeck.length === 0) return;
    if (this.currentCardIndex > 0) {
      this.currentCardIndex--;
      this.resetFlipState();
      this.displayCard();
    }
  }

  nextCard() {
    if (!this.studyDeck || this.studyDeck.length === 0) return;
    if (this.currentCardIndex < this.studyDeck.length - 1) {
      this.currentCardIndex++;
      this.resetFlipState();
      this.displayCard();
    }
  }

  shuffleCards() {
    if (!this.studyDeck || this.studyDeck.length <= 1) return;
    for (let i = this.studyDeck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.studyDeck[i], this.studyDeck[j]] = [this.studyDeck[j], this.studyDeck[i]];
    }
    this.currentCardIndex = 0;
    this.resetFlipState();
    this.displayCard();
    this.announceToScreenReader('Cards shuffled');
  }

  /**************************
   * Card rendering & flip
   **************************/
  displayCard() {
    // No deck/study mode -> show empty UI
    if (!this.studyDeck || this.studyDeck.length === 0) {
      this.elements.deckTitle.textContent = 'Select a Deck to Start';
      this.elements.deckDescription.textContent = '';
      this.elements.cardFront.innerHTML = '<p>Select a deck to start</p>';
      this.elements.cardBack.innerHTML = '<p>Card back content</p>';
      this.elements.cardProgress.textContent = '0 / 0';
      this.elements.prevBtn.disabled = true;
      this.elements.nextBtn.disabled = true;
      this.elements.flipBtn.disabled = true;
      this.updateEmptyStates();
      return;
    }

    // keep index in bounds
    if (this.currentCardIndex < 0) this.currentCardIndex = 0;
    if (this.currentCardIndex >= this.studyDeck.length) this.currentCardIndex = this.studyDeck.length - 1;

    const deck = this.getCurrentDeck();
    if (!deck) return;

    const card = this.studyDeck[this.currentCardIndex];
    this.elements.deckTitle.textContent = deck.name;
    this.elements.deckDescription.textContent = `Card ${this.currentCardIndex + 1} of ${this.studyDeck.length}`;
    this.elements.cardFront.innerHTML = `<p>${this.escapeHtml(card.front)}</p>`;
    this.elements.cardBack.innerHTML = `<p>${this.escapeHtml(card.back)}</p>`;
    this.elements.cardProgress.textContent = `${this.currentCardIndex + 1} / ${this.studyDeck.length}`;

    this.elements.prevBtn.disabled = this.currentCardIndex === 0;
    this.elements.nextBtn.disabled = this.currentCardIndex === this.studyDeck.length - 1;
    this.elements.flipBtn.disabled = false;

    // ensure flip CSS state matches boolean
    this.elements.cardInner.classList.toggle('flipped', this.isFlipped);

    this.updateEmptyStates();
  }

  toggleFlip() {
    if (!this.studyDeck || this.studyDeck.length === 0) return;
    this.isFlipped = !this.isFlipped;
    this.elements.cardInner.classList.toggle('flipped', this.isFlipped);
    this.elements.flipBtn.textContent = this.isFlipped ? 'Flip Back' : 'Flip';
    this.announceToScreenReader(this.isFlipped ? 'Card flipped. Now showing answer.' : 'Card flipped. Now showing question.');
  }

  resetFlipState() {
    this.isFlipped = false;
    if (this.elements.cardInner) this.elements.cardInner.classList.remove('flipped');
    if (this.elements.flipBtn) this.elements.flipBtn.textContent = 'Flip';
  }

  /**************************
   * Context menu (edit/delete)
   **************************/
  showActionsMenu(e) {
    e.preventDefault();
    if (!this.studyDeck || this.studyDeck.length === 0) return;

    const card = this.studyDeck[this.currentCardIndex];
    if (!card) return;

    const menu = this.elements.cardActionsMenu;
    menu.style.top = `${e.clientY}px`;
    menu.style.left = `${e.clientX}px`;
    menu.classList.remove('hidden');
    menu.setAttribute('aria-hidden', 'false');
    menu.dataset.cardId = card.id;
  }

  handleMenuAction(e) {
    const target = e.target.closest('.menu-item');
    if (!target) return;
    const action = target.dataset.action;
    const cardId = this.elements.cardActionsMenu.dataset.cardId;
    this.closeActionsMenu();

    if (action === 'edit') {
      this.openCardModal(cardId);
    } else if (action === 'delete') {
      this.deleteCard(cardId);
    }
  }

  closeActionsMenu() {
    const menu = this.elements.cardActionsMenu;
    menu.classList.add('hidden');
    menu.setAttribute('aria-hidden', 'true');
    delete menu.dataset.cardId;
  }

  handleDocumentClick(e) {
    const menu = this.elements.cardActionsMenu;
    if (!menu) return;
    if (!menu.classList.contains('hidden')) {
      if (!menu.contains(e.target) && e.target !== this.elements.card) {
        this.closeActionsMenu();
      }
    }
  }

  /**************************
   * Card Modal (create/edit)
   **************************/
  openCardModal(cardId = null) {
    const deck = this.getCurrentDeck();
    if (!deck) {
      alert('Please select a deck first');
      return;
    }

    this.editingCardId = cardId;
    if (cardId) {
      // edit
      const card = deck.cards.find((c) => c.id === cardId);
      if (card) {
        this.elements.modalTitle.textContent = 'Edit Card';
        this.elements.cardFrontInput.value = card.front;
        this.elements.cardBackInput.value = card.back;
      }
    } else {
      // new card
      this.elements.modalTitle.textContent = 'New Card';
      this.elements.cardForm.reset();
      this.elements.cardFrontInput.value = '';
      this.elements.cardBackInput.value = '';
    }

    this.elements.cardModal.classList.add('active');
    this.elements.cardModal.setAttribute('aria-hidden', 'false');
    this.elements.cardFrontInput.focus();
  }

  closeCardModal() {
    this.elements.cardModal.classList.remove('active');
    this.elements.cardModal.setAttribute('aria-hidden', 'true');
    this.editingCardId = null;
    this.elements.cardForm.reset();
    this.elements.formErrors.innerHTML = '';
  }

  handleCardSubmit(e) {
    e.preventDefault();
    if (!this.validateCardForm()) return;

    const front = this.elements.cardFrontInput.value.trim();
    const back = this.elements.cardBackInput.value.trim();

    const deck = this.getCurrentDeck();
    if (!deck) return;

    if (this.editingCardId) {
      // update
      const card = deck.cards.find((c) => c.id === this.editingCardId);
      if (card) {
        card.front = front;
        card.back = back;
      }
      if (this.studyDeck) {
        const s = this.studyDeck.find((c) => c.id === this.editingCardId);
        if (s) {
          s.front = front;
          s.back = back;
        }
      }
      this.announceToScreenReader('Card updated successfully');
    } else {
      // create
      const newCard = { id: `card-${Date.now()}`, front, back };
      deck.cards.push(newCard);
      if (this.studyDeck) this.studyDeck.push(JSON.parse(JSON.stringify(newCard)));
      this.announceToScreenReader('New card added to deck');
    }

    this.saveDecks();
    this.closeCardModal();
    this.displayCard();
    this.renderDecks();
  }

  deleteCard(cardId) {
    if (!confirm('Are you sure you want to delete this card?')) return;

    const deck = this.getCurrentDeck();
    if (!deck) return;

    deck.cards = deck.cards.filter((c) => c.id !== cardId);
    if (this.studyDeck) {
      this.studyDeck = this.studyDeck.filter((c) => c.id !== cardId);
      if (this.currentCardIndex >= this.studyDeck.length && this.studyDeck.length > 0) {
        this.currentCardIndex = this.studyDeck.length - 1;
      }
    }

    this.saveDecks();
    this.resetFlipState();
    this.displayCard();
    this.announceToScreenReader('Card deleted');
    this.renderDecks();
  }

  /**************************
   * Keyboard handling
   **************************/
  addKeyboardListener() {
    // add only once
    document.removeEventListener('keydown', this._boundKeyboardHandler);
    document.addEventListener('keydown', this._boundKeyboardHandler);
  }

  removeKeyboardListener() {
    document.removeEventListener('keydown', this._boundKeyboardHandler);
  }

  _handleStudyKeyboard(e) {
    // If modal active, let modal handle keys (escape closes)
    if (this.elements.cardModal.classList.contains('active')) {
      if (e.key === 'Escape') this.closeCardModal();
      return;
    }

    // If actions menu open, escape closes it
    if (!this.elements.cardActionsMenu.classList.contains('hidden')) {
      if (e.key === 'Escape') this.closeActionsMenu();
      return;
    }

    if (!this.studyDeck) return;

    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        this.previousCard();
        break;
      case 'ArrowRight':
        e.preventDefault();
        this.nextCard();
        break;
      case ' ':
        e.preventDefault();
        this.toggleFlip();
        break;
      case 'Escape':
        this.closeActionsMenu();
        break;
      default:
        break;
    }
  }

  /**************************
   * Validation, storage & utilities
   **************************/
  validateCardForm() {
    const front = this.elements.cardFrontInput.value.trim();
    const back = this.elements.cardBackInput.value.trim();
    const errors = [];

    this.elements.formErrors.innerHTML = '';
    this.elements.formErrors.classList.remove('active');

    if (!front) errors.push('Front (question) is required');
    else if (front.length < 2) errors.push('Front must be at least 2 characters');
    if (!back) errors.push('Back (answer) is required');
    else if (back.length < 2) errors.push('Back must be at least 2 characters');

    if (errors.length > 0) {
      this.elements.formErrors.innerHTML = errors.map((er) => `<p>⚠️ ${this.escapeHtml(er)}</p>`).join('');
      this.elements.formErrors.classList.add('active');
      this.announceToScreenReader(`Form validation failed: ${errors.join(', ')}`, 'assertive');
      return false;
    }
    return true;
  }

  saveDecks() {
    localStorage.setItem('decks', JSON.stringify(this.decks));
  }

  escapeHtml(text = '') {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  announceToScreenReader(message, priority = 'polite') {
    if (!this.elements.notifications) return;
    this.elements.notifications.setAttribute('aria-live', priority);
    this.elements.notifications.textContent = message;
    if (priority === 'polite') {
      setTimeout(() => {
        this.elements.notifications.textContent = '';
      }, 4000);
    }
  }

  updateEmptyStates() {
    const hasDecks = this.decks && this.decks.length > 0;
    const inStudyMode = this.studyDeck && this.studyDeck.length > 0;

    if (this.elements.emptyDecksState) {
      this.elements.emptyDecksState.style.display = hasDecks ? 'none' : 'block';
    }
    if (this.elements.emptyMainState) {
      this.elements.emptyMainState.style.display = inStudyMode ? 'none' : 'block';
    }

    const cardArea = document.querySelector('.card-area');
    if (cardArea) cardArea.style.display = inStudyMode ? 'flex' : 'none';

    const toolbar = document.querySelector('.toolbar');
    if (toolbar) toolbar.style.display = inStudyMode ? 'flex' : 'none';

    const controls = document.querySelector('.controls');
    if (controls) controls.style.display = inStudyMode ? 'flex' : 'none';
  }

  _cardClickHandler(e) {
    // If clicked on actions menu or menu items, ignore
    if (e.target.closest('#cardActionsMenu')) return;
    // Click on card toggles flip (unless clicking a control inside)
    if (e.target.closest('.card-front') || e.target.closest('.card-back') || e.target.closest('.card-inner')) {
      // toggle flip only when a deck is selected and study mode active
      if (this.studyDeck && this.studyDeck.length > 0) this.toggleFlip();
    }
  }
}

/**************************
 * Initialize App on DOM ready
 **************************/
document.addEventListener('DOMContentLoaded', () => {
  window.app = new FlashcardsApp();
});