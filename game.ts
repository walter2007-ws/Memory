type Level = "easy" | "medium" | "hard";

interface LevelConfig {
  cols: number;
  pairs: number;
}

interface Card {
  id: number;
  symbol: string;
  flipped: boolean;
  matched: boolean;
  el: HTMLButtonElement;
}

const LEVELS: Record<Level, LevelConfig> = {
  easy: { cols: 4, pairs: 6 },
  medium: { cols: 4, pairs: 8 },
  hard: { cols: 6, pairs: 18 },
};

const SYMBOLS: string[] = [
  "🍎", "🍋", "🍇", "🍓", "🥑", "🌽", "🍄", "🌶️", "🥕",
  "🐢", "🦊", "🐙", "🦋", "🐝", "🦉", "🐸", "🐧", "🦄",
];

const MISMATCH_DELAY_MS = 800;

function $<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) throw new Error(`No se encontró el elemento #${id}`);
  return el as T;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

class MemoryGame {
  private readonly boardEl = $<HTMLElement>("board");
  private readonly movesEl = $<HTMLElement>("moves");
  private readonly timeEl = $<HTMLElement>("time");
  private readonly bestEl = $<HTMLElement>("best");
  private readonly levelEl = $<HTMLSelectElement>("level");
  private readonly winEl = $<HTMLDialogElement>("win");
  private readonly winTextEl = $<HTMLElement>("win-text");

  private cards: Card[] = [];
  private flippedCards: Card[] = [];
  private moves = 0;
  private matchedPairs = 0;
  private seconds = 0;
  private timerId: number | null = null;
  private locked = false;
  private level: Level = "medium";

  constructor() {
    this.levelEl.addEventListener("change", () => this.start());
    $("restart").addEventListener("click", () => this.start());
    $("play-again").addEventListener("click", () => {
      this.winEl.close();
      this.start();
    });
    this.start();
  }

  private start(): void {
    this.level = this.levelEl.value as Level;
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
      const card: Card = { id, symbol, flipped: false, matched: false, el };
      el.addEventListener("click", () => this.onCardClick(card));
      this.boardEl.appendChild(el);
      return card;
    });
  }

  private createCardElement(symbol: string): HTMLButtonElement {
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

  private onCardClick(card: Card): void {
    if (this.locked || card.flipped || card.matched) return;

    if (this.timerId === null) this.startTimer();

    this.flip(card, true);
    this.flippedCards.push(card);

    if (this.flippedCards.length === 2) {
      this.moves++;
      this.movesEl.textContent = String(this.moves);
      this.checkMatch();
    }
  }

  private flip(card: Card, faceUp: boolean): void {
    card.flipped = faceUp;
    card.el.classList.toggle("flipped", faceUp);
    card.el.setAttribute("aria-label", faceUp ? `Carta ${card.symbol}` : "Carta oculta");
  }

  private checkMatch(): void {
    const [a, b] = this.flippedCards;
    this.flippedCards = [];

    if (a.symbol === b.symbol) {
      [a, b].forEach((c) => {
        c.matched = true;
        c.el.classList.add("matched");
        c.el.setAttribute("aria-label", `Pareja encontrada ${c.symbol}`);
      });
      this.matchedPairs++;
      if (this.matchedPairs === LEVELS[this.level].pairs) this.win();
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

  private win(): void {
    this.stopTimer();
    const previous = this.loadBest();
    const isRecord = previous === null || this.moves < previous;
    if (isRecord) this.saveBest(this.moves);
    this.updateBest();

    this.winTextEl.textContent =
      `Terminaste en ${this.moves} movimientos y ${formatTime(this.seconds)}.` +
      (isRecord ? " ¡Nuevo récord!" : "");
    window.setTimeout(() => this.winEl.showModal(), 500);
  }

  private startTimer(): void {
    this.timerId = window.setInterval(() => {
      this.seconds++;
      this.timeEl.textContent = formatTime(this.seconds);
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private storageKey(): string {
    return `memoria-mejor-${this.level}`;
  }

  private loadBest(): number | null {
    try {
      const raw = localStorage.getItem(this.storageKey());
      return raw === null ? null : Number(raw);
    } catch {
      return null;
    }
  }

  private saveBest(moves: number): void {
    try {
      localStorage.setItem(this.storageKey(), String(moves));
    } catch {
      /* almacenamiento no disponible */
    }
  }

  private updateBest(): void {
    const best = this.loadBest();
    this.bestEl.textContent = best === null ? "–" : String(best);
  }
}

document.addEventListener("DOMContentLoaded", () => new MemoryGame());
