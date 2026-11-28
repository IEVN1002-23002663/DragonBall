import {
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  computed,
  inject,
  signal,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { timeout } from "rxjs";
import { Character } from "./character";
import { DragonballService } from "./dragonball.service";

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

@Component({
  selector: "app-root",
  standalone: true,
  templateUrl: "./app.component.html",
  styleUrl: "./app.component.css",
})
export class AppComponent implements OnInit {
  private readonly service = inject(DragonballService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly storageKey = "dragonball-characters-v1";
  readonly characters = signal<Character[]>([]);
  readonly loading = signal(true);
  readonly online = signal(navigator.onLine);
  readonly saved = signal(false);
  readonly error = signal("");
  readonly query = signal("");
  readonly race = signal("");
  readonly page = signal(1);
  readonly installEvent = signal<InstallPrompt | null>(null);
  readonly installed = signal(
    window.matchMedia("(display-mode: standalone)").matches,
  );
  readonly pageSize = 12;
  readonly races = computed(() =>
    [
      ...new Set(
        this.characters()
          .map((c) => c.race)
          .filter(Boolean),
      ),
    ].sort(),
  );
  readonly filtered = computed(() => {
    const term = this.query().trim().toLocaleLowerCase();
    return this.characters().filter(
      (c) =>
        (!this.race() || c.race === this.race()) &&
        (!term || c.name.toLocaleLowerCase().includes(term)),
    );
  });
  readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.filtered().length / this.pageSize)),
  );
  readonly visible = computed(() =>
    this.filtered().slice(
      (this.page() - 1) * this.pageSize,
      this.page() * this.pageSize,
    ),
  );

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set("");
    this.service
      .getCharacters()
      .pipe(timeout(30000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.characters.set(data);
          this.page.set(1);
          this.saved.set(false);
          try {
            localStorage.setItem(this.storageKey, JSON.stringify(data));
          } catch {
            /* caché opcional */
          }
          this.loading.set(false);
        },
        error: () => {
          if (this.characters().length) {
            this.saved.set(true);
          } else {
            try {
              const data: unknown = JSON.parse(
                localStorage.getItem(this.storageKey) ?? "null",
              );
              if (Array.isArray(data) && data.length) {
                this.characters.set(data as Character[]);
                this.page.set(1);
                this.saved.set(true);
              }
            } catch {
              /* no hay copia válida */
            }
          }
          if (!this.characters().length)
            this.error.set(
              "No se pudo consultar la API. Conéctate a Internet e inténtalo de nuevo.",
            );
          this.loading.set(false);
        },
      });
  }

  search(value: string): void {
    this.query.set(value);
    this.page.set(1);
  }
  filter(value: string): void {
    this.race.set(value);
    this.page.set(1);
  }
  changePage(delta: number): void {
    this.page.set(
      Math.min(this.totalPages(), Math.max(1, this.page() + delta)),
    );
    document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
  }
  fallback(event: Event): void {
    const img = event.target as HTMLImageElement;
    if (!img.src.endsWith("/placeholder.svg")) img.src = "placeholder.svg";
  }
  @HostListener("window:online") onOnline(): void {
    this.online.set(true);
  }
  @HostListener("window:offline") onOffline(): void {
    this.online.set(false);
  }
  @HostListener("window:beforeinstallprompt", ["$event"]) onInstallPrompt(
    event: Event,
  ): void {
    event.preventDefault();
    this.installEvent.set(event as InstallPrompt);
  }
  @HostListener("window:appinstalled") onInstalled(): void {
    this.installed.set(true);
    this.installEvent.set(null);
  }
  async install(): Promise<void> {
    const event = this.installEvent();
    if (!event) return;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      if (choice.outcome === "accepted") this.installed.set(true);
    } finally {
      this.installEvent.set(null);
    }
  }
}
