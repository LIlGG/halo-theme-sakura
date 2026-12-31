import { documentFunction } from "../main";

const VIEWPORT_MARGIN = 12;
const FLYOUT_GAP = 10;
const CLOSE_DELAY_MS = 200;
const MIN_SUBMENU_HEIGHT = 140;

class DesktopHeaderMenu {
  private readonly events = new AbortController();
  private readonly closeTimers = new Map<HTMLElement, number>();
  private readonly openItems = new Set<HTMLElement>();
  private readonly mobileQuery = window.matchMedia("(max-width: 860px)");
  private resizeObserver?: ResizeObserver;
  private lastPointerType = "mouse";

  constructor(private readonly menuRoot: HTMLElement) {}

  public initialize() {
    document.documentElement.classList.add("sakura-menu-enhanced");
    const items = Array.from(this.menuRoot.querySelectorAll<HTMLElement>(".menu-item"));
    for (const item of items) {
      const submenu = this.getDirectSubmenu(item);
      if (!submenu) {
        continue;
      }
      item.classList.add("has-submenu");
      this.bindMenuItem(item, submenu);
    }

    const options = { signal: this.events.signal };
    window.addEventListener("resize", this.handleViewportChange, options);
    window.addEventListener("scroll", this.handleWindowScroll, { ...options, passive: true });
    this.menuRoot.addEventListener("scroll", this.handleMenuRootScroll, { ...options, passive: true });
    document.addEventListener("keydown", this.handleKeydown, options);
    document.addEventListener("pointerdown", this.handleOutsidePointer, options);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncHorizontalOverflow();
      });
      this.resizeObserver.observe(this.menuRoot);
    }

    this.syncHorizontalOverflow();
  }

  private syncHorizontalOverflow() {
    this.menuRoot.classList.remove("is-overflowing");
    if (this.mobileQuery.matches) {
      return;
    }
    const maxScrollLeft = this.menuRoot.scrollWidth - this.menuRoot.clientWidth;
    if (maxScrollLeft <= 1) {
      return;
    }
    this.menuRoot.classList.add("is-overflowing");
  }

  public destroy() {
    this.events.abort();
    this.resizeObserver?.disconnect();
    this.resizeObserver = undefined;
    for (const timer of this.closeTimers.values()) {
      window.clearTimeout(timer);
    }
    this.closeTimers.clear();
    this.closeAll();
  }

  private getDirectSubmenu(item: HTMLElement): HTMLElement | null {
    for (const child of Array.from(item.children)) {
      if (child instanceof HTMLElement && child.classList.contains("sub-menu")) {
        return child;
      }
    }
    return null;
  }

  private getDirectTriggerLink(item: HTMLElement): HTMLAnchorElement | null {
    for (const child of Array.from(item.children)) {
      if (child instanceof HTMLAnchorElement) {
        return child;
      }
    }
    return null;
  }

  private isTopLevelItem(item: HTMLElement): boolean {
    return item.parentElement === this.menuRoot;
  }

  private bindMenuItem(item: HTMLElement, submenu: HTMLElement) {
    const options = { signal: this.events.signal };
    const triggerLink = this.getDirectTriggerLink(item);

    item.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "touch" || this.mobileQuery.matches) {
          return;
        }
        this.openItem(item);
      },
      options
    );

    item.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType === "touch" || this.mobileQuery.matches) {
          return;
        }
        this.scheduleClose(item);
      },
      options
    );

    triggerLink?.addEventListener(
      "pointerdown",
      (event) => {
        this.lastPointerType = event.pointerType || "mouse";
      },
      options
    );

    triggerLink?.addEventListener(
      "click",
      (event) => {
        if (this.mobileQuery.matches || this.lastPointerType !== "touch") {
          return;
        }
        if (!this.openItems.has(item)) {
          event.preventDefault();
          this.openItem(item);
        }
      },
      options
    );

    item.addEventListener(
      "focusin",
      () => {
        if (this.mobileQuery.matches) {
          return;
        }
        this.openItem(item);
      },
      options
    );

    item.addEventListener(
      "focusout",
      (event) => {
        if (this.mobileQuery.matches) {
          return;
        }
        const nextFocus = event.relatedTarget;
        if (nextFocus instanceof Node && item.contains(nextFocus)) {
          return;
        }
        this.scheduleClose(item);
      },
      options
    );

    submenu.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "touch" || this.mobileQuery.matches) {
          return;
        }
        this.openItem(item);
      },
      options
    );

    submenu.addEventListener(
      "scroll",
      () => {
        this.handleSubmenuScroll(submenu);
      },
      { ...options, passive: true }
    );
  }

  private cancelClose(item: HTMLElement) {
    const timer = this.closeTimers.get(item);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      this.closeTimers.delete(item);
    }
  }

  private openItem(item: HTMLElement) {
    // Cancel pending close on this item and all ancestor items
    let ancestor: HTMLElement | null = item;
    while (ancestor && ancestor !== this.menuRoot) {
      if (ancestor.classList.contains("menu-item")) {
        this.cancelClose(ancestor);
      }
      ancestor = ancestor.parentElement;
    }

    // Close sibling open submenus immediately to prevent overlapping panels
    const parentList = item.parentElement;
    if (parentList) {
      for (const sibling of Array.from(parentList.children)) {
        if (sibling instanceof HTMLElement && sibling !== item && this.openItems.has(sibling)) {
          this.closeItemBranch(sibling);
        }
      }
    }

    const submenu = this.getDirectSubmenu(item);
    if (!submenu) {
      return;
    }

    const parentSubmenu = item.parentElement?.closest<HTMLElement>(".sub-menu");
    if (parentSubmenu) {
      parentSubmenu.style.animation = "none";
    }

    this.openItems.add(item);
    item.classList.add("is-submenu-open");
    submenu.classList.add("is-open");
    this.positionSubmenu(item, submenu);
  }

  private scheduleClose(item: HTMLElement) {
    this.cancelClose(item);
    const timer = window.setTimeout(() => {
      this.closeTimers.delete(item);
      this.closeItemBranch(item);
    }, CLOSE_DELAY_MS);
    this.closeTimers.set(item, timer);
  }

  private closeItemBranch(item: HTMLElement) {
    this.cancelClose(item);
    const submenu = this.getDirectSubmenu(item);
    if (submenu) {
      for (const childItem of Array.from(submenu.querySelectorAll<HTMLElement>(".menu-item.is-submenu-open"))) {
        this.closeItemBranch(childItem);
      }
      submenu.classList.remove("is-open", "is-scrollable", "is-flipped");
      submenu.style.removeProperty("top");
      submenu.style.removeProperty("left");
      submenu.style.removeProperty("max-height");
      submenu.style.removeProperty("animation");
      submenu.style.removeProperty("--submenu-arrow-left");
      submenu.style.removeProperty("--submenu-arrow-top");
    }
    item.classList.remove("is-submenu-open");
    this.openItems.delete(item);
  }

  private closeAll() {
    for (const item of Array.from(this.openItems)) {
      this.closeItemBranch(item);
    }
  }

  private positionSubmenu(item: HTMLElement, submenu: HTMLElement) {
    const triggerRect = item.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const headerRect = document.querySelector(".site-header .header-inner")?.getBoundingClientRect();
    const headerBottom = headerRect ? Math.max(headerRect.bottom, 0) : 75;

    // Reset constrained styles before measuring natural content size
    submenu.classList.remove("is-scrollable", "is-flipped");
    submenu.style.removeProperty("max-height");
    submenu.style.removeProperty("--submenu-arrow-left");
    submenu.style.removeProperty("--submenu-arrow-top");
    submenu.style.top = "0px";
    submenu.style.left = "0px";

    const naturalWidth = Math.min(submenu.offsetWidth, viewportWidth - VIEWPORT_MARGIN * 2);
    const naturalHeight = submenu.scrollHeight;

    if (this.isTopLevelItem(item)) {
      const top = Math.max(VIEWPORT_MARGIN, triggerRect.bottom);
      const availableHeight = Math.max(MIN_SUBMENU_HEIGHT, viewportHeight - top - VIEWPORT_MARGIN);
      const triggerCenter = triggerRect.left + triggerRect.width / 2;
      const preferredLeft = triggerCenter - naturalWidth / 2;
      const clampedLeft = Math.min(
        Math.max(VIEWPORT_MARGIN, preferredLeft),
        Math.max(VIEWPORT_MARGIN, viewportWidth - naturalWidth - VIEWPORT_MARGIN)
      );

      submenu.style.top = `${Math.round(top)}px`;
      submenu.style.left = `${Math.round(clampedLeft)}px`;

      const arrowOffset = Math.min(Math.max(16, triggerCenter - clampedLeft), Math.max(16, naturalWidth - 16));
      submenu.style.setProperty("--submenu-arrow-left", `${Math.round(arrowOffset)}px`);

      if (naturalHeight > availableHeight) {
        submenu.style.maxHeight = `${Math.floor(availableHeight)}px`;
        submenu.classList.add("is-scrollable");
      }
      return;
    }

    // Nested flyout submenu (2nd level and deeper)
    const parentSubmenu = item.parentElement?.closest<HTMLElement>(".sub-menu");
    const parentRect = parentSubmenu ? parentSubmenu.getBoundingClientRect() : triggerRect;
    const spaceRight = viewportWidth - parentRect.right - VIEWPORT_MARGIN;
    const spaceLeft = parentRect.left - VIEWPORT_MARGIN;
    const shouldFlipLeft = spaceRight < naturalWidth + FLYOUT_GAP && spaceLeft >= spaceRight;

    let left = shouldFlipLeft
      ? parentRect.left - naturalWidth - FLYOUT_GAP
      : parentRect.right + FLYOUT_GAP;

    left = Math.min(
      Math.max(VIEWPORT_MARGIN, left),
      Math.max(VIEWPORT_MARGIN, viewportWidth - naturalWidth - VIEWPORT_MARGIN)
    );

    if (shouldFlipLeft) {
      submenu.classList.add("is-flipped");
    }

    const minTop = Math.max(VIEWPORT_MARGIN, headerBottom + 6);
    const maxViewportHeight = Math.max(MIN_SUBMENU_HEIGHT, viewportHeight - minTop - VIEWPORT_MARGIN);
    const triggerCenterY = triggerRect.top + triggerRect.height / 2;

    let top = triggerCenterY - naturalHeight / 2;
    if (naturalHeight <= maxViewportHeight) {
      if (top + naturalHeight > viewportHeight - VIEWPORT_MARGIN) {
        top = viewportHeight - VIEWPORT_MARGIN - naturalHeight;
      }
      top = Math.max(minTop, top);
      const arrowTop = Math.min(Math.max(16, triggerCenterY - top), Math.max(16, naturalHeight - 16));
      submenu.style.setProperty("--submenu-arrow-top", `${Math.round(arrowTop)}px`);
    } else {
      top = minTop;
      submenu.style.maxHeight = `${Math.floor(maxViewportHeight)}px`;
      submenu.classList.add("is-scrollable");
    }

    submenu.style.top = `${Math.round(top)}px`;
    submenu.style.left = `${Math.round(left)}px`;
  }

  private handleMenuRootScroll = () => {
    this.syncHorizontalOverflow();
    if (this.openItems.size === 0) {
      return;
    }
    const rootRect = this.menuRoot.getBoundingClientRect();
    for (const item of Array.from(this.openItems)) {
      if (!this.isTopLevelItem(item)) {
        continue;
      }
      const itemRect = item.getBoundingClientRect();
      const isVisible = itemRect.right > rootRect.left + 4 && itemRect.left < rootRect.right - 4;
      if (!isVisible) {
        this.closeItemBranch(item);
        continue;
      }
      const submenu = this.getDirectSubmenu(item);
      if (submenu) {
        this.positionSubmenu(item, submenu);
      }
      for (const nestedItem of Array.from(this.openItems)) {
        if (nestedItem !== item && item.contains(nestedItem)) {
          const nestedSubmenu = this.getDirectSubmenu(nestedItem);
          if (nestedSubmenu) {
            this.positionSubmenu(nestedItem, nestedSubmenu);
          }
        }
      }
    }
  };

  private handleSubmenuScroll(parentSubmenu: HTMLElement) {
    const parentRect = parentSubmenu.getBoundingClientRect();
    for (const childItem of Array.from(parentSubmenu.children)) {
      if (!(childItem instanceof HTMLElement) || !this.openItems.has(childItem)) {
        continue;
      }
      const childRect = childItem.getBoundingClientRect();
      const isVisible = childRect.bottom > parentRect.top && childRect.top < parentRect.bottom;
      if (!isVisible) {
        this.closeItemBranch(childItem);
        continue;
      }
      const nestedSubmenu = this.getDirectSubmenu(childItem);
      if (nestedSubmenu) {
        this.positionSubmenu(childItem, nestedSubmenu);
      }
    }
  }

  private handleViewportChange = () => {
    this.syncHorizontalOverflow();
    if (this.mobileQuery.matches) {
      this.closeAll();
      return;
    }
    for (const item of this.openItems) {
      const submenu = this.getDirectSubmenu(item);
      if (submenu) {
        this.positionSubmenu(item, submenu);
      }
    }
  };

  private handleWindowScroll = () => {
    if (this.openItems.size === 0) {
      return;
    }
    this.handleViewportChange();
  };

  private handleKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && this.openItems.size > 0) {
      this.closeAll();
    }
  };

  private handleOutsidePointer = (event: PointerEvent) => {
    if (this.openItems.size === 0) {
      return;
    }
    if (event.target instanceof Node && this.menuRoot.contains(event.target)) {
      return;
    }
    this.closeAll();
  };
}

export class HeaderMenu {
  private instance?: DesktopHeaderMenu;

  @documentFunction()
  public registerDesktopHeaderMenu() {
    this.instance?.destroy();
    this.instance = undefined;

    const menuRoot = document.querySelector<HTMLElement>(".site-header .navbar .menu-root");
    if (!menuRoot) {
      return;
    }

    this.instance = new DesktopHeaderMenu(menuRoot);
    this.instance.initialize();
  }
}
