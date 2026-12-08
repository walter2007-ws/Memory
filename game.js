"use strict";
const LEVELS = {
    easy: { cols: 4, pairs: 6 },
    medium: { cols: 4, pairs: 8 },
    hard: { cols: 6, pairs: 18 },
};
const SYMBOLS = [
    "🍎", "🍋", "🍇", "🍓", "🥑", "🌽", "🍄", "🌶️", "🥕",
    "🐢", "🦊", "🐙", "🦋", "🐝", "🦉", "🐸", "🐧", "🦄",
];
const MISMATCH_DELAY_MS = 800;
function $(id) {
    const el = document.getElementById(id);
    if (!el)
        throw new Error(`No se encontró el elemento #${id}`);
    return el;
}
function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}
function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
}
class MemoryGame {
    constructor() {
        this.boardEl = $("board");
        this.movesEl = $("moves");
        this.timeEl = $("time");
        this.bestEl = $("best");
        this.levelEl = $("level");
        this.winEl = $("win");
        this.winTextEl = $("win-text");
        this.cards = [];
        this.flippedCards = [];
        this.moves = 0;
        this.matchedPairs = 0;
        this.seconds = 0;
        this.timerId = null;
        this.locked = false;
        this.level = "medium";
        this.levelEl.addEventListener("change", () => this.start());
        $("restart").addEventListener("click", () => this.start());
        $("play-again").addEventListener("click", () => {
            this.winEl.close();
            this.start();
        });
        this.start();
    }
    start() {
        this.level = this.levelEl.value;
        const { cols, pairs } = LEVELS[this.level];
        this.stopTimer();
        this.seconds = 0;
        this.moves = 0;
        this.matchedPairs = 0;
        this.flippedCards = [];
        this.locked = false;
        this.timeEl.textContent = formatTime(0);
        this.movesEl.textContent = "0";
        this.updateBest();
        const symbols = shuffle(SYMBOLS).slice(0, pairs);
        const deck = shuffle([...symbols, ...symbols]);
        this.boardEl.innerHTML = "";
        this.boardEl.style.setProperty("--cols", String(cols));
        this.cards = deck.map((symbol, id) => {
            const el = this.createCardElement(symbol);
            const card = { id, symbol, flipped: false, matched: false, el };
            el.addEventListener("click", () => this.onCardClick(card));
            this.boardEl.appendChild(el);
            return card;
        });
    }
    createCardElement(symbol) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "card";
        btn.setAttribute("aria-label", "Carta oculta");
        btn.innerHTML = `
      <span class="card-inner">
        <span class="face back"></span>
        <span class="face front" aria-hidden="true">${symbol}</span>
      </span>`;
        return btn;
    }
    onCardClick(card) {
        if (this.locked || card.flipped || card.matched)
            return;
        if (this.timerId === null)
            this.startTimer();
        this.flip(card, true);
        this.flippedCards.push(card);
        if (this.flippedCards.length === 2) {
            this.moves++;
            this.movesEl.textContent = String(this.moves);
            this.checkMatch();
        }
    }
    flip(card, faceUp) {
        card.flipped = faceUp;
        card.el.classList.toggle("flipped", faceUp);
        card.el.setAttribute("aria-label", faceUp ? `Carta ${card.symbol}` : "Carta oculta");
    }
    checkMatch() {
        const [a, b] = this.flippedCards;
        this.flippedCards = [];
        if (a.symbol === b.symbol) {
            [a, b].forEach((c) => {
                c.matched = true;
                c.el.classList.add("matched");
                c.el.setAttribute("aria-label", `Pareja encontrada ${c.symbol}`);
            });
            this.matchedPairs++;
            if (this.matchedPairs === LEVELS[this.level].pairs)
                this.win();
            return;
        }
        this.locked = true;
        [a, b].forEach((c) => c.el.classList.add("shake"));
        window.setTimeout(() => {
            [a, b].forEach((c) => {
                c.el.classList.remove("shake");
                this.flip(c, false);
            });
            this.locked = false;
        }, MISMATCH_DELAY_MS);
    }
    win() {
        this.stopTimer();
        const previous = this.loadBest();
        const isRecord = previous === null || this.moves < previous;
        if (isRecord)
            this.saveBest(this.moves);
        this.updateBest();
        this.winTextEl.textContent =
            `Terminaste en ${this.moves} movimientos y ${formatTime(this.seconds)}.` +
                (isRecord ? " ¡Nuevo récord!" : "");
        window.setTimeout(() => this.winEl.showModal(), 500);
    }
    startTimer() {
        this.timerId = window.setInterval(() => {
            this.seconds++;
            this.timeEl.textContent = formatTime(this.seconds);
        }, 1000);
    }
    stopTimer() {
        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
            this.timerId = null;
        }
    }
    storageKey() {
        return `memoria-mejor-${this.level}`;
    }
    loadBest() {
        try {
            const raw = localStorage.getItem(this.storageKey());
            return raw === null ? null : Number(raw);
        }
        catch {
            return null;
        }
    }
    saveBest(moves) {
        try {
            localStorage.setItem(this.storageKey(), String(moves));
        }
        catch {
            /* almacenamiento no disponible */
        }
    }
    updateBest() {
        const best = this.loadBest();
        this.bestEl.textContent = best === null ? "–" : String(best);
    }
}
document.addEventListener("DOMContentLoaded", () => new MemoryGame());
