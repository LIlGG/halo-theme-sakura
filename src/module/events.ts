import { documentFunction, sakura } from "../main";
import { WindowEventProxy } from "../utils/eventProxy";
declare const SearchWidget: any;

/**
 * 全局事件模块
 */
export class Events {
  /**
   * 注册搜索事件，兼容搜索组件 2.3.x 及以下版本
   *
   * @returns
   */
  @documentFunction(false)
  public searchModal() {
    const jsToggerSearch = document.querySelector(".searchbox") as HTMLElement;
    if (!jsToggerSearch) {
      return;
    }

    if (!sakura.getPageConfig("showSearchModal")) {
      jsToggerSearch.addEventListener("click", () => {
        SearchWidget.open();
      });
      return;
    }

    const jsSearchModal = document.querySelector(".search-form.search-form-modal") as HTMLElement;
    if (!jsSearchModal) {
      return;
    }
    jsToggerSearch.addEventListener("click", () => {
      jsSearchModal.classList.add("is-visible");
    });

    const handlePjaxSearch = (event: SubmitEvent) => {
      if (!sakura.$pjax) {
        return;
      }
      event.preventDefault();
      const form = event.target;
      if (!(form && form instanceof HTMLFormElement)) {
        return;
      }
      const action = form.action;
      const keyword = form.keyword;
      sakura.$pjax.loadUrl(`${action}?${encodeURIComponent(keyword.name)}=${encodeURIComponent(keyword.value)}`);
      jsSearchModal.classList.remove("is-visible");
      sakura.$pjax.refresh();

      // 移动端的情况下，搜索后隐藏搜索框
      this.closeMobileNav();
    };

    const searchForms = document.querySelectorAll(".search-form") as NodeListOf<HTMLElement>;
    searchForms.forEach((searchForm: HTMLElement) => {
      searchForm.addEventListener("submit", handlePjaxSearch);
    });

    const jsSearchClose = document.querySelector(".search-close") as HTMLElement;
    if (!jsSearchClose) {
      return;
    }

    jsSearchClose.addEventListener("click", () => {
      jsSearchModal.classList.remove("is-visible");
    });
  }

  /**
   * 注册滚动事件
   *
   */
  @documentFunction(false)
  public registerScrollEvent() {
    const offset = (document.querySelector(".site-header") as HTMLElement)?.offsetHeight || 75;
    const backToTopElement = document.querySelector(".cd-top") as HTMLElement | null;
    const mobileBackToTopElement = document.querySelector(".m-cd-top") as HTMLElement | null;
    const changeSkinElement = document.querySelector(".change-skin-gear") as HTMLElement | null;
    const mobileChangeSkinElement = document.querySelector(".mobile-change-skin") as HTMLElement | null;

    const toggleBackToTopVisibility = (isVisible: boolean) => {
      if (backToTopElement) {
        if (isVisible) {
          backToTopElement.classList.add("cd-is-visible");
        } else {
          backToTopElement.classList.remove("cd-is-visible");
        }
      }
    };

    const updateBackToTopPosition = () => {
      if (backToTopElement) {
        const backToTopOffset = backToTopElement.offsetHeight || 0;
        if (document.documentElement.scrollTop > offset) {
          backToTopElement.style.top = backToTopOffset > window.innerHeight
            ? `${window.innerHeight - backToTopOffset - offset}px`
            : "0";
        } else {
          backToTopElement.style.top = "-900px";
        }
      }
    };

    const updateChangeSkinPosition = () => {
      if (changeSkinElement) {
        changeSkinElement.style.bottom = document.documentElement.scrollTop > offset ? "0" : "-100px";
      }
    };

    const toggleMobileVisibility = () => {
      if (document.documentElement.scrollTop > 0) {
        mobileBackToTopElement?.classList.add("cd-is-visible");
        mobileChangeSkinElement?.classList.add("cd-is-visible");
      } else {
        mobileBackToTopElement?.classList.remove("cd-is-visible");
        mobileChangeSkinElement?.classList.remove("cd-is-visible");
      }
    };

    // 滚动事件监听（使用 rAF 合并每帧更新，减少重复布局计算）
    let scrollFrame = 0;
    const handleScroll = () => {
      scrollFrame = 0;
      toggleBackToTopVisibility(document.documentElement.scrollTop > offset);
      updateBackToTopPosition();
      updateChangeSkinPosition();
      toggleMobileVisibility();
    };
    window.addEventListener(
      "scroll",
      () => {
        if (scrollFrame) {
          return;
        }
        scrollFrame = window.requestAnimationFrame(handleScroll);
      },
      { passive: true }
    );
  }

  /**
   * 注册回到顶部点击事件
   */

  @documentFunction(false)
  public registerBackToTopEvent() {
    const backToTopElements = document.querySelectorAll(".cd-top, .m-cd-top");
    backToTopElements.forEach((backToTopElement) => {
      backToTopElement.addEventListener("click", (event) => {
        event.preventDefault();
        if (window.pageYOffset > 0) {
          window.scrollTo({
            top: 0,
            behavior: "smooth",
          });
        }
      });
    });
  }

  /**
   * 注册监听复制事件
   */
  @documentFunction(false)
  public registerCopyEvent() {
    WindowEventProxy.addEventListener(
      "copy",
      () => {
        if (sakura.$toast) {
          sakura.$toast.create(
            sakura.translate("common.events.copy", "复制成功！<br>Copied to clipboard successfully!"),
            2000
          );
        }
      },
      2000
    );
  }

  /**
   * 注册代码块双击放大事件
   */
  @documentFunction()
  public registerCodeBlockZoomEvent() {
    const preElements = document.querySelectorAll("pre") as NodeListOf<HTMLElement>;
    preElements.forEach((preElement) => {
      preElement.addEventListener("dblclick", (event) => {
        if (event.target !== preElement) {
          return;
        }
        preElement.classList.toggle("code-block-fullscreen");
        document.querySelector("html")?.classList.toggle("code-block-fullscreen-html-scroll");
      });
    });
  }

  /**
   * 注册 hashchange 事件
   */
  @documentFunction(false)
  public registerNavigationChangeEvent() {
    window.addEventListener(
      "hashchange",
      (event: Event) => {
        const hashchangeEvent = event as HashChangeEvent;
        if (hashchangeEvent.oldURL.includes("#gallery-")) {
          return;
        }
        const id = location.hash.substring(1);
        if (!id.match(/^[A-z0-9_-]+$/)) {
          return;
        }
        const targetElement = document.getElementById(id);
        if (!targetElement) {
          return;
        }
        if (!targetElement.tagName.match(/^(?:a|select|input|button|textarea)$/i)) {
          targetElement.tabIndex = -1;
        }
        targetElement.focus();
      },
      false
    );
  }

  /**
   * 注册移动端导航栏事件
   *
   * @description: Register mobile navigation event
   * @param {*}
   * @return {*}
   */
  @documentFunction(false)
  public registerMobileNav() {
    const documents = document.querySelectorAll(".container, .site-nav-toggle, .site-sidebar");
    document.querySelector(".nav-toggle")?.addEventListener("click", (event) => {
      event.stopPropagation();
      event.preventDefault();
      documents.forEach((element) => {
        element.classList.add("open");
      });
    });

    document.querySelector(".sidebar-close")?.addEventListener("click", (event) => {
      event.stopPropagation();
      this.closeMobileNav();
    });

    document.querySelector(".container")?.addEventListener("click", (event) => {
      const siteSidebarElement = document.querySelector(".site-sidebar");
      if (siteSidebarElement && siteSidebarElement.classList.contains("open")) {
        event.stopPropagation();
        event.preventDefault();
        this.closeMobileNav();
      }
    });

    document.querySelectorAll(".menu-root .menu-item").forEach((element) => {
      element.addEventListener("click", () => {
        this.closeMobileNav();
      });
    });
  }

  public closeMobileNav() {
    const documents = document.querySelectorAll(".container, .site-nav-toggle, .site-sidebar");
    documents.forEach((element) => {
      element.classList.remove("open");
    });
  }

  /**
   * 注册导航栏滚动事件
   *
   * @description: Register header event
   * @param {*}
   * @return {*}
   */
  @documentFunction(false)
  public registerHeaderEvent() {
    const topmostCoordinate = 0;
    let currentTopCoordinate = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop;
    let nprogressInstance: any = null;
    let nprogressPromise: Promise<any> | null = null;
    let scrollFrame = 0;

    const getNProgress = () => {
      if (nprogressInstance) {
        return Promise.resolve(nprogressInstance);
      }
      if (!nprogressPromise) {
        // @ts-ignore
        nprogressPromise = import("nprogress").then((module) => {
          nprogressInstance = module.default;
          nprogressInstance.configure({
            minimum: 0,
            template: `
          <div class="bar" role="bar">
            <div class="peg"></div>
          </div>`,
          });
          return nprogressInstance;
        });
      }
      return nprogressPromise;
    };

    const updateHeaderOnScroll = () => {
      scrollFrame = 0;
      const scrollTopCoordinate = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop;
      const siteHeaderElement = document.querySelector(".site-header");
      if (scrollTopCoordinate === topmostCoordinate) {
        siteHeaderElement?.classList.remove("yya");
      } else {
        siteHeaderElement?.classList.add("yya");
      }
      if (scrollTopCoordinate > currentTopCoordinate) {
        siteHeaderElement?.classList.remove("sabit");
      } else {
        siteHeaderElement?.classList.add("sabit");
      }
      currentTopCoordinate = scrollTopCoordinate;

      const surPlus = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      if (surPlus <= 0) {
        return;
      }
      const coorY = Math.min(1, Math.max(0, scrollTopCoordinate / surPlus));
      getNProgress().then((np) => {
        np.set(coorY);
      });
    };

    window.addEventListener(
      "scroll",
      () => {
        if (scrollFrame) {
          return;
        }
        scrollFrame = window.requestAnimationFrame(updateHeaderOnScroll);
      },
      { passive: true }
    );
  }

  /**
   * 注册 list-pagination 分页加载事件
   *
   * @description: Register list-pagination event
   * @param {*}
   * @return {*}
   */
  @documentFunction()
  public registerPostListPaginationEvent() {
    const paginationElement = document.getElementById("pagination");
    if (!paginationElement) {
      return;
    }
    const listPaginationLinkElement = paginationElement.querySelector("a");
    if (!listPaginationLinkElement) {
      return;
    }
    listPaginationLinkElement.addEventListener("click", (event) => {
      event.preventDefault();
      const postListElement = document.getElementById("main");
      if (!postListElement) {
        return;
      }
      const targetElement = event.target as HTMLLinkElement;
      const url = targetElement.href;
      targetElement.classList.add("loading");
      targetElement.textContent = "";
      fetch(url, {
        method: "GET",
      })
        .then((response) => response.text())
        .then((html) => {
          const parser = new DOMParser();
          const doc = parser.parseFromString(html, "text/html");
          const postListNewElements = doc.querySelectorAll("#main .post");
          if (postListNewElements && postListNewElements.length > 0) {
            postListNewElements.forEach((element) => {
              postListElement.appendChild(element);
            });
          }
          // 绑定新的 DOM 元素至 pjax 上
          if (sakura.$pjax) {
            sakura.$pjax.refresh(postListElement);
          }
          const nextPaginationElement = doc.querySelector("#pagination a") as HTMLLinkElement;
          if (nextPaginationElement) {
            targetElement.href = nextPaginationElement.href;
          } else {
            paginationElement.innerHTML = `<span>${sakura.translate("page.theend", "没有更多文章了")}</span>`;
          }
        })
        .catch((error) => {
          console.error(error);
        })
        .finally(() => {
          targetElement.classList.remove("loading");
          targetElement.textContent = sakura.translate("page.next", "下一页");
          if (sakura.$localize) {
            sakura.$localize(".post");
          }
        });
      return false;
    });
  }

  /**
   * 注册主题切换事件
   */
  @documentFunction(false)
  public registerThemeChangeEvent() {
    const themeMenuElement = document.querySelector(".skin-menu");
    if (!themeMenuElement) {
      return;
    }

    const scrollCloseThreshold = 20;
    let scrollLeftOnOpen = window.scrollX;
    let scrollTopOnOpen = window.scrollY;
    const themeChangeButtonElements = document.querySelectorAll(".theme-change-js");
    themeChangeButtonElements.forEach((element) => {
      element.addEventListener("click", () => {
        if (themeMenuElement.classList.toggle("show")) {
          scrollLeftOnOpen = window.scrollX;
          scrollTopOnOpen = window.scrollY;
        }
      });
    });

    window.addEventListener(
      "scroll",
      () => {
        if (!themeMenuElement.classList.contains("show")) {
          return;
        }
        // Measure from opening so small scroll steps still add up to the closing threshold.
        const scrollDistance = Math.max(
          Math.abs(window.scrollX - scrollLeftOnOpen),
          Math.abs(window.scrollY - scrollTopOnOpen)
        );
        if (scrollDistance >= scrollCloseThreshold) {
          themeMenuElement.classList.remove("show");
        }
      },
      { passive: true }
    );
  }

  /**
   * 注册每项主题点击事件及默认主题
   */
  @documentFunction(false)
  public registerThemeItemClickEventAndDefaultTheme() {
    const themeModelElement = document.querySelector(".skin-menu") as HTMLElement;
    const themeItemElements = themeModelElement?.querySelectorAll(".skin-menu .menu-item");
    themeItemElements?.forEach((element) => {
      const themeData: ThemeItemOptions = JSON.parse(element.getAttribute("data-item") || "{}");
      if (themeData.bg_isdefault) {
        this.registerThemeRevert(themeData);
      }
      element.addEventListener("click", () => {
        this.registerThemeRevert(themeData);
        localStorage.setItem("sakuraTheme", JSON.stringify(themeData));
        // 隐藏主题开关
        themeModelElement?.classList.remove("show");
        localStorage.setItem("systemMode", "false");
      });
    });
  }

  /**
   * 注册主题回显功能
   */
  @documentFunction(false)
  public registerThemeRevert(themeData?: ThemeItemOptions) {
    if (!themeData) {
      const localThemeData = localStorage.getItem("sakuraTheme");
      if (!localThemeData) {
        return;
      }
      themeData = JSON.parse(localThemeData);
    }
    const bodyElement = document.querySelector("body") as HTMLBodyElement;
    if (themeData?.bg_url) {
      bodyElement.style.backgroundImage = `url(${themeData?.bg_url})`;
    } else {
      bodyElement.style.backgroundImage = "";
    }
    if (themeData?.bg_night) {
      bodyElement.classList.add("dark");
    } else {
      bodyElement.classList.remove("dark");
    }

    bodyElement.style.backgroundSize = "";
    bodyElement.style.backgroundRepeat = "";
    switch (themeData?.bg_img_strategy) {
      case "cover":
        bodyElement.style.backgroundSize = "cover";
        bodyElement.style.backgroundRepeat = "no-repeat";
        break;
      case "no-repeat":
      case "repeat":
        bodyElement.style.backgroundRepeat = themeData.bg_img_strategy;
        break;
      default:
        break;
    }
  }

  /**
   * 监听系统暗色模式切换事件
   *
   * 切换为跟随系统的暗色模式有以下几种情况：
   * 1、用户未手动选择主题且站点未将深色主题设为默认时，跟随系统暗色模式
   * 2、站点默认主题明确为深色主题（bg_isdefault 且 bg_night）时，首次访问保持站点默认深色模式
   * 3、用户手动切换主题后，将 systemMode 设置为 false
   * 4、监听到系统暗色模式实时切换事件时，跟随系统并将 systemMode 设置为 true
   */
  @documentFunction(false)
  public registerSystemDarkModeChangeEvent() {
    const bodyElement = document.querySelector("body") as HTMLBodyElement;
    const systemMode = localStorage.getItem("systemMode");
    const hasLocalTheme = Boolean(localStorage.getItem("sakuraTheme"));
    const systemDarkMode = window.matchMedia("(prefers-color-scheme: dark)");

    const defaultThemeIsDark = !hasLocalTheme && bodyElement.classList.contains("dark");
    if (systemMode === "true" || (!systemMode && !defaultThemeIsDark)) {
      if (systemDarkMode.matches) {
        bodyElement.classList.add("dark");
      } else {
        bodyElement.classList.remove("dark");
      }
    }

    systemDarkMode.addEventListener("change", (event) => {
      if (event.matches) {
        bodyElement.classList.add("dark");
      } else {
        bodyElement.classList.remove("dark");
      }
      localStorage.setItem("systemMode", "true");
    });
  }
}

interface ThemeItemOptions {
  bg_name: string;
  bg_url?: string;
  bg_img_strategy: string;
  bg_icon: string;
  bg_night: boolean;
  bg_isdefault: boolean;
}