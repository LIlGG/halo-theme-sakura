import { documentFunction } from "../main";

const REVEAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const CARD_REVEAL_SELECTOR = ".post-list-thumb, .post-list";
const FEATURE_REVEAL_SELECTOR = ".top-feature-item";

type MotionModule = typeof import("motion");

class MotionRevealController {
  private readonly reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  private motionScope?: ReturnType<MotionModule["scopeMotion"]>;
  private initToken = 0;

  constructor() {
    this.reducedMotionQuery.addEventListener("change", () => {
      this.initialize();
    });
  }

  public initialize(): void {
    this.initToken += 1;
    const currentToken = this.initToken;
    this.motionScope?.cancel();
    this.motionScope = undefined;

    if (this.reducedMotionQuery.matches) {
      return;
    }

    const cards = Array.from(document.querySelectorAll<HTMLElement>(CARD_REVEAL_SELECTOR)).filter((element) => {
      return element.dataset.motionRevealed !== "true";
    });
    const features = Array.from(document.querySelectorAll<HTMLElement>(FEATURE_REVEAL_SELECTOR)).filter((element) => {
      return element.dataset.motionRevealed !== "true";
    });

    if (cards.length === 0 && features.length === 0) {
      return;
    }

    void import("motion").then(({ animate, inView, scopeMotion }) => {
      if (currentToken !== this.initToken || this.reducedMotionQuery.matches) {
        return;
      }

      this.motionScope = scopeMotion((scope) => {
        if (features.length > 0) {
          inView(
            features,
            (element) => {
              if (!(element instanceof HTMLElement)) {
                return;
              }
              if (scope.state !== "active" || element.dataset.motionRevealed === "true") {
                return;
              }
              element.dataset.motionRevealed = "true";
              const index = features.indexOf(element);
              const delay = Math.min(Math.max(index, 0) * 0.06, 0.24);
              animate(
                element,
                { opacity: [0.25, 1], transform: ["translateY(14px)", "none"] },
                { duration: 0.4, delay, ease: REVEAL_EASE }
              );
            },
            { amount: 0.1 }
          );
        }

        if (cards.length > 0) {
          inView(
            cards,
            (element) => {
              if (!(element instanceof HTMLElement)) {
                return;
              }
              if (scope.state !== "active" || element.dataset.motionRevealed === "true") {
                return;
              }
              element.dataset.motionRevealed = "true";
              animate(
                element,
                { opacity: [0.25, 1], transform: ["translateY(16px)", "none"] },
                { duration: 0.42, ease: REVEAL_EASE }
              );
            },
            { amount: 0.08 }
          );
        }
      });
    });
  }
}

let motionController: MotionRevealController | undefined;

/**
 * 全局动效增强模块：为首页卡片与聚焦项提供节制的视口入场动效，
 * 并在 `prefers-reduced-motion: reduce` 下自动停用。
 */
export class MotionEffects {
  /**
   * 初始化当前页面的视口入场动效（支持 PJAX 切换后自动清理与重建）。
   */
  @documentFunction(true)
  public initializeRevealAnimations(): void {
    if (!motionController) {
      motionController = new MotionRevealController();
    }
    motionController.initialize();
  }
}
