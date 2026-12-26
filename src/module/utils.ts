import { documentFunction, sakura } from "../main";

export class Utils {
  /**
   * 按需加载 header 头部动画 css
   */
  @documentFunction(false)
  public loadHeaderAnimationCss() {
    const menuItemSvgElements = document.querySelectorAll(".menu-item .animation") as NodeListOf<HTMLElement>;
    if (menuItemSvgElements && menuItemSvgElements.length > 0) {
      import("font-awesome-animation/css/font-awesome-animation.min.css");
    }
  }

  /**
   * 注册吸底模式 APlayer (Fixed APlayer)
   */
  @documentFunction(false)
  public registerFixedAPlayer() {
    const aplayerFloat = sakura.getThemeConfig("additional", "aplayer_float", Boolean)?.valueOf();
    if (!aplayerFloat) {
      return;
    }

    const musicHost = sakura.getThemeConfig("additional", "aplayer_host", String)?.valueOf();
    const musicServer = sakura.getThemeConfig("additional", "aplayer_server", String)?.valueOf();
    const musicType = sakura.getThemeConfig("additional", "aplayer_type", String)?.valueOf();
    const musicId = sakura.getThemeConfig("additional", "aplayer_id", String)?.valueOf();
    const lyricsEnabled = sakura.getThemeConfig("additional", "aplayer_lrc", Boolean)?.valueOf() !== false;

    // http://example.com/api.php?server=:server&type=:type&id=:id&r=:r
    const musicAPI = `${musicHost}?server=${musicServer}&type=${musicType}&id=${musicId}&r=${Math.random()}`;

    fetch(musicAPI)
      .then((response) => response.json())
      .then((data) => {
        // @ts-ignore
        import("aplayer").then(async (module) => {
          await import("aplayer/dist/APlayer.min.css");
          const APlayer = module.default;
          const aplayerElement = createFixedAPlayerElement();
          const flxedAplayerOptions = {
            container: aplayerElement,
            mini: true,
            fixed: true,
            autoplay: sakura.getThemeConfig("additional", "aplayer_autoplay", Boolean)?.valueOf() || false,
            mutex: true,
            lrcType: 3,
            preload: sakura.getThemeConfig("additional", "aplayer_preload", String)?.valueOf() || "auto",
            theme: sakura.getThemeConfig("additional", "aplayer_theme", String)?.valueOf() || "#2980b9",
            loop: "all",
            order: sakura.getThemeConfig("additional", "aplayer_order", String)?.valueOf() || "list",
            volume: sakura.getThemeConfig("additional", "aplayer_volume", Number)?.valueOf() || null,
            listFolded: false,
            listMaxHeight: "250px",
            customAudioType: null,
            storageName: "sakura",
            audio: {},
          };

          flxedAplayerOptions.audio = data;
          const fixAplayer = new APlayer(flxedAplayerOptions);
          const lrcButton = aplayerElement.querySelector(".aplayer-icon-lrc");
          const miniSwitcher = aplayerElement.querySelector(".aplayer-miniswitcher");
          const playlist = aplayerElement.querySelector(".aplayer-list");
          let lyricsManuallyHidden = false;

          const hideLyrics = () => {
            fixAplayer.lrc.hide();
            lrcButton?.classList.add("aplayer-icon-lrc-inactivity");
          };
          const showLyricsAutomatically = () => {
            if (!lyricsEnabled || lyricsManuallyHidden) {
              return;
            }
            fixAplayer.lrc.show();
            lrcButton?.classList.remove("aplayer-icon-lrc-inactivity");
          };

          hideLyrics();
          // 为按钮增加 hover
          aplayerElement.querySelector(".aplayer-body")?.classList.add("ap-hover");
          fixAplayer.on("play", showLyricsAutomatically);
          fixAplayer.on("listshow", showLyricsAutomatically);
          miniSwitcher?.addEventListener("click", () => {
            if (fixAplayer.mode === "normal" && !playlist?.classList.contains("aplayer-list-hide")) {
              showLyricsAutomatically();
            }
          });
          lrcButton?.addEventListener("click", () => {
            lyricsManuallyHidden = lrcButton.classList.contains("aplayer-icon-lrc-inactivity");
          });
        });
      })
      .catch((error) => {
        console.error("APlayer API Error: ", error);
      });

    const createFixedAPlayerElement = () => {
      if (document.querySelector("#aplayer-float")) {
        return document.querySelector("#aplayer-float") as HTMLElement;
      }
      const fixedAPlayerElement = document.createElement("div") as HTMLElement;
      fixedAPlayerElement.id = "aplayer-float";
      fixedAPlayerElement.classList.add("aplayer");
      fixedAPlayerElement.classList.add("aplayer-float");

      document.body.appendChild(fixedAPlayerElement);
      return fixedAPlayerElement;
    };
  }

  @documentFunction()
  public registerHeaderClass() {
    const containerElement = document.querySelector(".container") as HTMLElement;
    if (sakura.getPageConfig("_templateId") === "index") {
      containerElement.classList.add("is-homepage");
    } else {
      containerElement.classList.remove("is-homepage");
    }
  }

  @documentFunction()
  public wrapTableWithBox() {
    const contentElement = document.querySelector(".entry-content");
    const tableElements = contentElement?.querySelectorAll("table");
    tableElements?.forEach((tableElement) => {
      if (tableElement.parentElement?.classList.contains("table-wrapper")) {
        return;
      }
      const tableWrapper = document.createElement("div");
      tableWrapper.classList.add("table-wrapper");
      tableElement.parentNode?.insertBefore(tableWrapper, tableElement);
      tableWrapper.appendChild(tableElement);
    });
  }

  @documentFunction()
  public wrapWithFancybox() {
    const contentElements = document.querySelectorAll(".fancybox-content") as NodeListOf<HTMLElement>;
    contentElements?.forEach((contentElement) => {
      if (contentElement.classList.contains("gallery")) {
        return;
      }
      this.wrapImageWithBox(contentElement);
      import("@fancyapps/ui").then(async (module) => {
        await import("@fancyapps/ui/dist/fancybox/fancybox.css");
        await module.Fancybox.bind(contentElement, '[data-fancybox="gallery"]');
      });
    });
  }

  private wrapImageWithBox(contentElement: HTMLElement) {
    const imageElements = contentElement?.querySelectorAll("img:not(.avatar)") as NodeListOf<HTMLElement>;
    if (!imageElements) {
      return;
    }
    imageElements.forEach((imageElement) => {
      if (imageElement.closest("a")) {
        return;
      }
      const imageWrapper = this.buildFancybox(imageElement);
      imageWrapper.classList.add("image-wrapper");
    });
  }

  private buildFancybox(element: HTMLElement) {
    const wrapper = document.createElement("a");
    wrapper.setAttribute("data-fancybox", "gallery");
    if (element.getAttribute("data-src")) {
      wrapper.setAttribute("href", element.getAttribute("data-src") || "");
    } else {
      wrapper.setAttribute("href", element.getAttribute("src") || "");
    }
    element.parentNode?.insertBefore(wrapper, element);
    element.classList.add("gallery");
    wrapper.appendChild(element);
    return wrapper;
  }

  /**
   * 注册 highlight (代码高亮) 功能
   * 考虑到，此功能属于常用功能，因此将其注册到 Sakura 主题中，而不是采取插件的方式。
   * 另外，注入到主题中，将能够完全掌握 highlight 的初始化时机，这对于主题性能优化是有好处的。
   */
  @documentFunction()
  public registerHighlight() {
    const preElements = Array.from(document.querySelectorAll<HTMLElement>("pre")).filter((preElement) => {
      if (preElement.dataset.sakuraHighlighted === "true") {
        return false;
      }
      return Boolean(preElement.querySelector("code"));
    });
    if (preElements.length === 0) {
      return;
    }

    const isCodeLine = sakura.getThemeConfig("post", "code_line", Boolean)?.valueOf();

    import("highlight.js").then(async (highlight) => {
      let highlightLineNumber: any = null;
      if (isCodeLine) {
        // @ts-ignore
        highlightLineNumber = await import("../libs/highlightjs-line-numbers");
        highlightLineNumber.registerHljsLineNumbers(highlight.default);
        highlightLineNumber.injectHljsLineNumbersCss();
      }

      preElements.forEach((preElement) => {
        const codeElement = preElement.querySelector<HTMLElement>("code");
        if (!codeElement || preElement.dataset.sakuraHighlighted === "true") {
          return;
        }
        preElement.dataset.sakuraHighlighted = "true";
        preElement.classList.add("highlight-wrap");
        preElement.setAttribute("autocomplete", "off");
        preElement.setAttribute("autocorrect", "off");
        preElement.setAttribute("autocapitalize", "off");
        preElement.setAttribute("spellcheck", "false");
        preElement.setAttribute("contenteditable", "false");

        let lang = "";
        codeElement.classList.forEach((className) => {
          if (className.startsWith("language-")) {
            lang = className.replace("language-", "");
          }
        });

        const language = highlight.default.getLanguage(lang);
        if (!language) {
          if (lang) {
            codeElement.classList.remove(`language-${lang}`);
          }
          const autoLanguage = highlight.default.highlightAuto(codeElement.textContent || "");
          lang = autoLanguage.language || "text";
          codeElement.classList.add(`language-${lang}`);
        }
        codeElement.setAttribute("data-rel", lang.toUpperCase());
        codeElement.classList.add(lang.toLowerCase());
        highlight.default.highlightElement(codeElement);

        if (isCodeLine && highlightLineNumber) {
          // @ts-ignore
          highlight.default.lineNumbersBlock(codeElement);
        }
      });
    });
  }

  /**
   * 注册代码块 copy 功能
   */
  @documentFunction()
  public registerCopyCode() {
    const codeElements = Array.from(document.querySelectorAll<HTMLElement>("pre code")).filter((codeElement) => {
      return !codeElement.parentElement?.querySelector(".copy-code");
    });
    if (codeElements.length === 0) {
      return;
    }

    import("clipboard").then((module) => {
      codeElements.forEach((codeElement) => {
        if (codeElement.parentElement?.querySelector(".copy-code")) {
          return;
        }
        const copyElement = document.createElement("span");
        copyElement.classList.add("copy-code");
        copyElement.classList.add("flex-child-center");
        copyElement.setAttribute("title", sakura.translate("common.copy_code", "复制代码"));
        copyElement.innerHTML = `<span class="iconify" data-icon="fa:clipboard"></span>`;
        codeElement.after(copyElement);
        new module.default(copyElement, {
          target: () => codeElement,
        });
      });
    });
  }

  private tocbotModule: any = null;

  /**
   * 注册 Toc (目录)
   */
  @documentFunction()
  public registerToc() {
    const tocContainerElements = document.querySelectorAll(".toc-container");
    if (tocContainerElements.length === 0) {
      if (this.tocbotModule) {
        this.tocbotModule.destroy();
      }
      return;
    }

    const headerOffset = 75;
    import("tocbot").then((tocbot) => {
      this.tocbotModule = tocbot.default;
      tocbot.default.destroy();
      tocContainerElements.forEach((tocContainerElement) => {
        const tocElement = tocContainerElement.querySelector(".toc");
        const offset = tocContainerElement.getBoundingClientRect().top + window.scrollY;
        const collapseDepth = sakura.getThemeConfig("post", "toc_depth", Number)?.valueOf();
        if (!tocElement) {
          return;
        }
        tocbot.default.init({
          tocElement: tocElement,
          // @ts-ignore
          contentSelector: [".entry-content", ".links"],
          headingSelector: "h1, h2, h3, h4, h5",
          collapseDepth: collapseDepth,
          scrollSmooth: true,
          headingsOffset: -(offset - headerOffset),
          scrollSmoothOffset: -headerOffset,
          disableTocScrollSync: true,
        });
      });
    });
  }
}
