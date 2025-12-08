// ============================================================================
// FLASHCARDS APP - Complete Implementation
// ============================================================================

// State Management
class FlashcardsApp {
    constructor() {
        this.decks = JSON.parse(localStorage.getItem('decks')) || this.getDefaultDecks();
        this.currentDeckId = null;
        this.currentCardIndex = 0;
        this.isFlipped = false;
        this.editingCardId = null;
        
        this.initializeDOM();
        this.attachEventListeners();
        this.renderDecks();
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
                ]
            },
            {
                id: 'deck-2',
                name: 'Biology 101',
                cards: [
                    { id: 'card-4', front: 'What is photosynthesis?', back: 'Process where plants convert light into chemical energy' },
                    { id: 'card-5', front: 'What is the powerhouse of the cell?', back: 'Mitochondria' },
                ]
            }
        ];
    }

    initializeDOM() {
        // Store references to DOM elements
        this.elements = {
            // Header
            newDeckBtn: document.getElementById('newDeckBtn'),
            
            // Sidebar
            decksList: document.getElementById('decks'),
            
            // Main area
            deckTitle: document.getElementById('deckTitle'),
            searchInput: document.getElementById('searchInput'),
            shuffleBtn: document.getElementById('shuffleBtn'),
            newCardBtn: document.getElementById('newCardBtn'),
            
            // Card display
            card: document.getElementById('card'),
            cardInner: document.querySelector('.card-inner'),
            cardFront: document.querySelector('.card-front'),
            cardBack: document.querySelector('.card-back'),
            cardProgress: document.getElementById('cardProgress'),
            
            // Controls
            prevBtn: document.getElementById('prevBtn'),
            flipBtn: document.getElementById('flipBtn'),
            nextBtn: document.getElementById('nextBtn'),
            
            // Modal
            cardModal: document.getElementById('cardModal'),
            modalTitle: document.getElementById('modalTitle'),
            cardForm: document.getElementById('cardForm'),
            cardFrontInput: document.getElementById('cardFront'),
            cardBackInput: document.getElementById('cardBack'),
            closeModalBtn: document.getElementById('closeModalBtn'),
            cancelCardBtn: document.getElementById('cancelCardBtn'),
            
            // Actions menu
            cardActionsMenu: document.getElementById('cardActionsMenu'),
            modalOverlay: document.querySelector('.modal-overlay'),
        };
    }

    attachEventListeners() {
        // Sidebar deck selection
        this.elements.decksList.addEventListener('click', (e) => this.handleDeckClick(e));
        
        // Card modal
        this.elements.newCardBtn.addEventListener('click', () => this.openCardModal());
        this.elements.closeModalBtn.addEventListener('click', () => this.closeCardModal());
        this.elements.cancelCardBtn.addEventListener('click', () => this.closeCardModal());
        this.elements.modalOverlay.addEventListener('click', () => this.closeCardModal());
        this.elements.cardForm.addEventListener('submit', (e) => this.handleCardSubmit(e));
        
        // Card controls
        this.elements.flipBtn.addEventListener('click', () => this.toggleFlip());
        this.elements.prevBtn.addEventListener('click', () => this.previousCard());
        this.elements.nextBtn.addEventListener('click', () => this.nextCard());
        this.elements.shuffleBtn.addEventListener('click', () => this.shuffleCards());
        
        // Keyboard navigation
        document.addEventListener('keydown', (e) => this.handleKeyboard(e));
        
        // Card click for actions menu
        this.elements.card.addEventListener('contextmenu', (e) => this.showActionsMenu(e));
        this.elements.card.addEventListener('click', (e) => this.handleCardClick(e));
        
        // Actions menu delegation
        this.elements.cardActionsMenu.addEventListener('click', (e) => this.handleMenuAction(e));
        
        // Close menu on outside click
        document.addEventListener('click', (e) => this.handleDocumentClick(e));
    }

    // ========================================================================
    // DECK MANAGEMENT
    // ========================================================================

    renderDecks() {
        this.elements.decksList.innerHTML = '';
        this.decks.forEach(deck => {
            const li = document.createElement('li');
            li.dataset.deckId = deck.id;
            li.textContent = `${deck.name} (${deck.cards.length})`;
            if (this.currentDeckId === deck.id) {
                li.classList.add('active');
            }
            this.elements.decksList.appendChild(li);
        });
    }

    handleDeckClick(e) {
        if (e.target.tagName === 'LI') {
            const deckId = e.target.dataset.deckId;
            this.selectDeck(deckId);
        }
    }

    selectDeck(deckId) {
        this.currentDeckId = deckId;
        this.currentCardIndex = 0;
        this.resetFlipState();
        this.renderDecks();
        this.displayCard();
    }

    getCurrentDeck() {
        return this.decks.find(d => d.id === this.currentDeckId);
    }

    // ========================================================================
    // CARD DISPLAY & NAVIGATION
    // ========================================================================

    displayCard() {
        if (!this.currentDeckId) {
            this.elements.deckTitle.textContent = 'Select a Deck';
            this.elements.cardFront.innerHTML = '<p>Select a deck to start</p>';
            this.elements.cardBack.innerHTML = '<p>Card back content</p>';
            this.elements.cardProgress.textContent = '0 / 0';
            this.elements.prevBtn.disabled = true;
            this.elements.nextBtn.disabled = true;
            this.elements.flipBtn.disabled = true;
            return;
        }

        const deck = this.getCurrentDeck();
        if (!deck || deck.cards.length === 0) {
            this.elements.deckTitle.textContent = deck?.name || 'Empty Deck';
            this.elements.cardFront.innerHTML = '<p>No cards in this deck</p>';
            this.elements.cardBack.innerHTML = '<p>Add a card to get started</p>';
            this.elements.prevBtn.disabled = true;
            this.elements.nextBtn.disabled = true;
            this.elements.flipBtn.disabled = true;
            return;
        }

        // Ensure index is in bounds
        this.currentCardIndex = Math.max(0, Math.min(this.currentCardIndex, deck.cards.length - 1));
        
        const card = deck.cards[this.currentCardIndex];
        this.elements.deckTitle.textContent = deck.name;
        this.elements.cardFront.innerHTML = `<p>${this.escapeHtml(card.front)}</p>`;
        this.elements.cardBack.innerHTML = `<p>${this.escapeHtml(card.back)}</p>`;
        this.elements.cardProgress.textContent = `${this.currentCardIndex + 1} / ${deck.cards.length}`;

        // Update button states
        this.elements.prevBtn.disabled = this.currentCardIndex === 0;
        this.elements.nextBtn.disabled = this.currentCardIndex === deck.cards.length - 1;
        this.elements.flipBtn.disabled = false;
    }

    previousCard() {
        if (this.currentCardIndex > 0) {
            this.currentCardIndex--;
            this.resetFlipState();
            this.displayCard();
        }
    }

    nextCard() {
        const deck = this.getCurrentDeck();
        if (deck && this.currentCardIndex < deck.cards.length - 1) {
            this.currentCardIndex++;
            this.resetFlipState();
            this.displayCard();
        }
    }

    shuffleCards() {
        const deck = this.getCurrentDeck();
        if (deck && deck.cards.length > 0) {
            // Fisher-Yates shuffle
            for (let i = deck.cards.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                [deck.cards[i], deck.cards[j]] = [deck.cards[j], deck.cards[i]];
            }
            this.currentCardIndex = 0;
            this.resetFlipState();
            this.saveDecks();
            this.displayCard();
        }
    }

    // ========================================================================
    // CARD FLIP ANIMATION
    // ========================================================================

    toggleFlip() {
        this.isFlipped = !this.isFlipped;
        this.elements.cardInner.classList.toggle('flipped', this.isFlipped);
        this.elements.flipBtn.textContent = this.isFlipped ? 'Flip Back' : 'Flip';
    }

    resetFlipState() {
        this.isFlipped = false;
        this.elements.cardInner.classList.remove('flipped');
        this.elements.flipBtn.textContent = 'Flip';
    }

    // ========================================================================
    // CARD CRUD OPERATIONS
    // ========================================================================

    openCardModal(cardId = null) {
        this.editingCardId = cardId;
        const deck = this.getCurrentDeck();

        if (!deck) {
            alert('Please select a deck first');
            return;
        }

        if (cardId) {
            // Edit mode
            const card = deck.cards.find(c => c.id === cardId);
            if (card) {
                this.elements.modalTitle.textContent = 'Edit Card';
                this.elements.cardFrontInput.value = card.front;
                this.elements.cardBackInput.value = card.back;
                this.elements.cardFrontInput.focus();
            }
        } else {
            // New card mode
            this.elements.modalTitle.textContent = 'New Card';
            this.elements.cardFrontInput.value = '';
            this.elements.cardBackInput.value = '';
            this.elements.cardFrontInput.focus();
        }

        this.elements.cardModal.classList.add('active');
        this.elements.cardModal.setAttribute('aria-hidden', 'false');
    }

    closeCardModal() {
        this.elements.cardModal.classList.remove('active');
        this.elements.cardModal.setAttribute('aria-hidden', 'true');
        this.editingCardId = null;
        this.elements.cardForm.reset();
    }

    handleCardSubmit(e) {
        e.preventDefault();

        const front = this.elements.cardFrontInput.value.trim();
        const back = this.elements.cardBackInput.value.trim();

        if (!front || !back) {
            alert('Please fill in both fields');
            return;
        }

        const deck = this.getCurrentDeck();
        if (!deck) return;

        if (this.editingCardId) {
            // Update existing card
            const card = deck.cards.find(c => c.id === this.editingCardId);
            if (card) {
                card.front = front;
                card.back = back;
            }
        } else {
            // Create new card
            const newCard = {
                id: `card-${Date.now()}`,
                front,
                back
            };
            deck.cards.push(newCard);
        }

        this.saveDecks();
        this.displayCard();
        this.closeCardModal();
    }

    deleteCard(cardId) {
        if (!confirm('Are you sure you want to delete this card?')) {
            return;
        }

        const deck = this.getCurrentDeck();
        if (deck) {
            deck.cards = deck.cards.filter(c => c.id !== cardId);
            
            // Adjust current index if necessary
            if (this.currentCardIndex >= deck.cards.length && deck.cards.length > 0) {
                this.currentCardIndex = deck.cards.length - 1;
            }

            this.saveDecks();
            this.resetFlipState();
            this.displayCard();
        }
    }

    // ========================================================================
    // CARD ACTIONS MENU
    // ========================================================================

    showActionsMenu(e) {
        e.preventDefault();
        const deck = this.getCurrentDeck();
        if (!deck || deck.cards.length === 0) return;

        const card = deck.cards[this.currentCardIndex];
        const rect = this.elements.card.getBoundingClientRect();
        
        this.elements.cardActionsMenu.style.top = `${e.clientY}px`;
        this.elements.cardActionsMenu.style.left = `${e.clientX}px`;
        this.elements.cardActionsMenu.classList.remove('hidden');
        this.elements.cardActionsMenu.setAttribute('aria-hidden', 'false');

        // Store current card ID for menu action handler
        this.elements.cardActionsMenu.dataset.cardId = card.id;
    }

    handleMenuAction(e) {
        if (!e.target.classList.contains('menu-item')) return;

        const action = e.target.dataset.action;
        const cardId = this.elements.cardActionsMenu.dataset.cardId;

        if (action === 'edit') {
            this.closeActionsMenu();
            this.openCardModal(cardId);
        } else if (action === 'delete') {
            this.closeActionsMenu();
            this.deleteCard(cardId);
        }
    }

    closeActionsMenu() {
        this.elements.cardActionsMenu.classList.add('hidden');
        this.elements.cardActionsMenu.setAttribute('aria-hidden', 'true');
    }

    handleDocumentClick(e) {
        if (!this.elements.cardActionsMenu.classList.contains('hidden')) {
            if (!this.elements.cardActionsMenu.contains(e.target) && e.target !== this.elements.card) {
                this.closeActionsMenu();
            }
        }
    }

    // ========================================================================
    // KEYBOARD NAVIGATION
    // ========================================================================

    handleKeyboard(e) {
        if (this.elements.cardModal.classList.contains('active')) {
            if (e.key === 'Escape') {
                this.closeCardModal();
            }
            return;
        }

        switch (e.key) {
            case 'ArrowLeft':
                this.previousCard();
                break;
            case 'ArrowRight':
                this.nextCard();
                break;
            case ' ':
                e.preventDefault();
                this.toggleFlip();
                break;
            case 'Escape':
                this.closeActionsMenu();
                break;
        }
    }

    // ========================================================================
    // STORAGE & UTILITIES
    // ========================================================================

    saveDecks() {
        localStorage.setItem('decks', JSON.stringify(this.decks));
    }

    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    handleCardClick(e) {
        // Only toggle flip on direct card click (not on buttons or menu)
        if (e.target.closest('.card-actions-menu')) return;
    }
}

// ============================================================================
// INITIALIZE APP
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    window.app = new FlashcardsApp();
    window.app.displayCard();
});
