import { documentFunction } from "../main";
import { getLandmarkAssetUrl, resolveLandmarkKey, type LandmarkKey } from "./languageLandmarks";

const SCROLL_CLOSE_THRESHOLD = 24;

export class LanguageSwitcher {
  private openScrollX = 0;
  private openScrollY = 0;

  @documentFunction(false)
  public registerGlobalListeners(): void {
    document.addEventListener("click", (event) => {
      this.handleOutsideClick(event);
    });

    document.addEventListener("keydown", (event) => {
      this.handleKeydown(event);
    });

    window.addEventListener(
      "scroll",
      () => {
        this.handleScrollClose();
      },
      { passive: true }
    );
  }

  @documentFunction(true)
  public initializeSwitchers(): void {
    const desktopSwitchers = document.querySelectorAll<HTMLDetailsElement>("[data-language-switcher]");
    desktopSwitchers.forEach((switcher) => {
      this.hydrateDesktopSwitcher(switcher);
    });

    const mobileCards = document.querySelectorAll<HTMLElement>("[data-mobile-language-card]");
    mobileCards.forEach((card) => {
      this.hydrateMobileCard(card);
    });
  }

  private hydrateDesktopSwitcher(switcher: HTMLDetailsElement): void {
    if (switcher.dataset.languageBound === "true") {
      return;
    }
    switcher.dataset.languageBound = "true";

    const currentLocale = switcher.dataset.currentLocale || "";
    const currentName = switcher.dataset.currentName || "";
    const landmarkBase = switcher.dataset.landmarkBase;
    const trigger = switcher.querySelector<HTMLElement>("summary");
    const landmarkStage = switcher.querySelector<HTMLElement>("[data-language-landmark]");
    const captionName = switcher.querySelector<HTMLElement>("[data-language-caption-name]");
    const captionLocale = switcher.querySelector<HTMLElement>("[data-language-caption-locale]");
    const panel = switcher.querySelector<HTMLElement>("[data-language-panel]");
    const options = Array.from(switcher.querySelectorAll<HTMLAnchorElement>("[data-language-option]"));

    let landmarksMounted = false;
    const ensureLandmarks = () => {
      if (landmarksMounted || !landmarkStage) {
        return;
      }
      landmarksMounted = true;
      const locales = [currentLocale, ...options.map((link) => link.dataset.languageOption || "")];
      this.renderLandmarkLayers(landmarkStage, landmarkBase, locales, currentLocale, false);
    };

    const previewLocale = (locale: string, name: string) => {
      ensureLandmarks();
      if (landmarkStage) {
        this.activateLandmarkLayer(landmarkStage, locale);
      }
      if (captionName && name) {
        captionName.textContent = name;
      }
      if (captionLocale && locale) {
        captionLocale.textContent = locale;
      }
    };

    const restoreCurrent = () => {
      if (landmarksMounted && landmarkStage) {
        this.activateLandmarkLayer(landmarkStage, currentLocale);
      }
      if (captionName && currentName) {
        captionName.textContent = currentName;
      }
      if (captionLocale && currentLocale) {
        captionLocale.textContent = currentLocale;
      }
    };

    if (trigger) {
      trigger.addEventListener("pointerenter", ensureLandmarks, { once: true });
      trigger.addEventListener("focus", ensureLandmarks, { once: true });
    }

    options.forEach((link) => {
      const optionLocale = link.dataset.languageOption || currentLocale;
      const optionName = link.dataset.languageName || currentName;

      link.addEventListener("pointerenter", () => {
        previewLocale(optionLocale, optionName);
      });

      link.addEventListener("focus", () => {
        previewLocale(optionLocale, optionName);
      });
    });

    if (panel) {
      panel.addEventListener("pointerleave", () => {
        restoreCurrent();
      });
    }

    switcher.addEventListener("focusout", (event) => {
      if (!switcher.open) {
        return;
      }
      const nextTarget = event.relatedTarget;
      if (nextTarget instanceof Node && !switcher.contains(nextTarget)) {
        switcher.open = false;
      }
    });

    switcher.addEventListener("toggle", () => {
      if (switcher.open) {
        ensureLandmarks();
        this.openScrollX = window.scrollX;
        this.openScrollY = window.scrollY;
        this.closeOtherSwitchers(switcher);
      }
      restoreCurrent();
    });
  }

  private hydrateMobileCard(card: HTMLElement): void {
    if (card.dataset.languageBound === "true") {
      return;
    }
    card.dataset.languageBound = "true";

    const currentLocale = card.dataset.currentLocale || "";
    const landmarkBase = card.dataset.landmarkBase;
    const landmarkStage = card.querySelector<HTMLElement>("[data-language-landmark]");
    if (!landmarkStage) {
      return;
    }
    this.renderLandmarkLayers(landmarkStage, landmarkBase, [currentLocale], currentLocale, true);
  }

  private renderLandmarkLayers(
    stage: HTMLElement,
    landmarkBase: string | undefined,
    locales: string[],
    activeLocale: string,
    lazy: boolean
  ): void {
    const uniqueKeys = new Set<LandmarkKey>();
    for (const locale of locales) {
      uniqueKeys.add(resolveLandmarkKey(locale));
    }
    if (uniqueKeys.size === 0) {
      uniqueKeys.add("default");
    }

    const activeKey = resolveLandmarkKey(activeLocale);
    stage.innerHTML = "";

    uniqueKeys.forEach((key) => {
      const layer = document.createElement("div");
      layer.className = key === activeKey ? "header-language-landmark-layer is-active" : "header-language-landmark-layer";
      layer.dataset.landmarkKey = key;

      const image = document.createElement("img");
      image.src = getLandmarkAssetUrl(landmarkBase, key);
      image.alt = "";
      image.decoding = "async";
      image.draggable = false;
      if (lazy) {
        image.loading = "lazy";
      }

      layer.appendChild(image);
      stage.appendChild(layer);
    });
  }

  private activateLandmarkLayer(stage: HTMLElement, locale: string): void {
    const targetKey = resolveLandmarkKey(locale);
    const layers = stage.querySelectorAll<HTMLElement>("[data-landmark-key]");
    layers.forEach((layer) => {
      layer.classList.toggle("is-active", layer.dataset.landmarkKey === targetKey);
    });
  }

  private closeOtherSwitchers(except: HTMLDetailsElement): void {
    const openSwitchers = document.querySelectorAll<HTMLDetailsElement>("[data-language-switcher][open]");
    openSwitchers.forEach((switcher) => {
      if (switcher !== except) {
        switcher.open = false;
      }
    });
  }

  private handleOutsideClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Node)) {
      return;
    }
    const openSwitchers = document.querySelectorAll<HTMLDetailsElement>("[data-language-switcher][open]");
    openSwitchers.forEach((switcher) => {
      if (!switcher.contains(target)) {
        switcher.open = false;
      }
    });
  }

  private handleScrollClose(): void {
    const openSwitchers = document.querySelectorAll<HTMLDetailsElement>("[data-language-switcher][open]");
    if (openSwitchers.length === 0) {
      return;
    }
    const scrollDistance = Math.max(
      Math.abs(window.scrollX - this.openScrollX),
      Math.abs(window.scrollY - this.openScrollY)
    );
    if (scrollDistance < SCROLL_CLOSE_THRESHOLD) {
      return;
    }
    openSwitchers.forEach((switcher) => {
      switcher.open = false;
    });
  }

  private handleKeydown(event: KeyboardEvent): void {
    const openSwitcher = document.querySelector<HTMLDetailsElement>("[data-language-switcher][open]");
    if (!openSwitcher) {
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      openSwitcher.open = false;
      const trigger = openSwitcher.querySelector<HTMLElement>("summary");
      if (trigger) {
        trigger.focus();
      }
      return;
    }

    const activeElement = document.activeElement;
    if (!(activeElement instanceof HTMLElement) || !openSwitcher.contains(activeElement)) {
      return;
    }

    const options = Array.from(openSwitcher.querySelectorAll<HTMLAnchorElement>("[data-language-option]"));
    if (options.length === 0) {
      return;
    }

    const currentIndex = options.indexOf(activeElement as HTMLAnchorElement);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      const nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % options.length;
      options[nextIndex].focus();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      const prevIndex = currentIndex <= 0 ? options.length - 1 : currentIndex - 1;
      options[prevIndex].focus();
      return;
    }

    if (event.key === "Home") {
      event.preventDefault();
      options[0].focus();
      return;
    }

    if (event.key === "End") {
      event.preventDefault();
      options[options.length - 1].focus();
    }
  }
}
