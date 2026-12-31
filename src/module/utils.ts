import { documentFunction, sakura, type ThemeConfig } from "../main";

export class Utils {
  private runtimeInterval?: number;

  /**
   * 实时更新页脚站点运行时间
   */
  @documentFunction(false)
  public registerSiteRuntime() {
    const runtimeElements = Array.from(
      document.querySelectorAll<HTMLElement>(".footer-runtime-value[data-launch-date]")
    );
    if (runtimeElements.length === 0) {
      return;
    }

    const parseLaunchTimestamp = (raw: string): number | null => {
      const trimmed = raw.trim();
      if (!trimmed) {
        return null;
      }
      // 按本地时区解析纯日期（YYYY-MM-DD / YYYY/MM/DD），避免 Date.parse 按 UTC 解析产生时区偏差
      const dateOnlyMatch = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(trimmed);
      if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);
        const localDate = new Date(year, month - 1, day, 0, 0, 0, 0);
        const isExactDate =
          localDate.getFullYear() === year &&
          localDate.getMonth() === month - 1 &&
          localDate.getDate() === day;
        return isExactDate ? localDate.getTime() : null;
      }
      const normalized = trimmed.replace(/\s+/, "T");
      const timestamp = Date.parse(normalized);
      return Number.isFinite(timestamp) ? timestamp : null;
    };

    const renderRuntime = () => {
      const now = Date.now();
      runtimeElements.forEach((element) => {
        const launchTs = parseLaunchTimestamp(element.dataset.launchDate || "");
        if (launchTs === null) {
          const row = element.closest<HTMLElement>(".footer-runtime-row");
          if (row) {
            row.hidden = true;
          }
          const band = element.closest<HTMLElement>(".footer-status-band");
          if (band && !band.querySelector(".footer-stats-row")) {
            band.hidden = true;
          }
          return;
        }
        const diffSec = Math.max(0, Math.floor((now - launchTs) / 1000));
        const days = Math.floor(diffSec / 86400);
        const hours = Math.floor((diffSec % 86400) / 3600);
        const minutes = Math.floor((diffSec % 3600) / 60);
        const seconds = diffSec % 60;

        const dText = sakura.translate("common.days", `${days} 天`, { count: days });
        const hText = sakura.translate("common.hours", `${hours} 小时`, { count: hours });
        const mText = sakura.translate("common.minutes", `${minutes} 分钟`, { count: minutes });
        const sText = sakura.translate("common.seconds", `${seconds} 秒`, { count: seconds });
        element.textContent = `${dText} ${hText} ${mText} ${sText}`;
      });
    };

    renderRuntime();
    // sakura:i18n 在定义 sakura.$t 前派发，延后至微任务确保能读取已挂载的 $t
    window.addEventListener("sakura:i18n", () => {
      queueMicrotask(renderRuntime);
    });
    if (this.runtimeInterval !== undefined) {
      window.clearInterval(this.runtimeInterval);
    }
    this.runtimeInterval = window.setInterval(renderRuntime, 1000);
  }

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
   * 注册吸底模式 APlayer (Fixed APlayer)，支持 Meting 主备多节点故障转移及本地自定义歌单降级
   */
  @documentFunction(false)
  public registerFixedAPlayer() {
    const aplayerFloat = sakura.getThemeConfig("additional", "aplayer_float", Boolean)?.valueOf();
    if (!aplayerFloat) {
      return;
    }

    const sourceMode = sakura.getThemeConfig("additional", "aplayer_source_mode", String)?.valueOf() || "meting";
    const primaryHost = sakura.getThemeConfig("additional", "aplayer_host", String)?.valueOf() || "";
    const backupHostsRaw = sakura.getThemeConfig("additional", "aplayer_backup_hosts", String)?.valueOf() || "";
    const musicServer = sakura.getThemeConfig("additional", "aplayer_server", String)?.valueOf() || "netease";
    const musicType = sakura.getThemeConfig("additional", "aplayer_type", String)?.valueOf() || "playlist";
    const musicId = sakura.getThemeConfig("additional", "aplayer_id", String)?.valueOf() || "";
    const lyricsEnabled = sakura.getThemeConfig("additional", "aplayer_lrc", Boolean)?.valueOf() !== false;

    const resolveDefaultCover = (): string => {
      const distAssetEl = document.querySelector<HTMLLinkElement | HTMLScriptElement>(
        'link[href*="/assets/dist/"], script[src*="/assets/dist/"]'
      );
      const assetUrl = distAssetEl?.getAttribute("href") || distAssetEl?.getAttribute("src") || "";
      const assetsIdx = assetUrl.indexOf("/assets/dist/");
      if (assetsIdx !== -1) {
        return `${assetUrl.slice(0, assetsIdx)}/assets/images/default/avatar.webp`;
      }
      return "/themes/theme-sakura/assets/images/default/avatar.webp";
    };

    const getCustomPlaylist = (): Array<{ name: string; artist: string; url: string; cover: string; lrc?: string }> => {
      const wrappedPlaylist = sakura.getThemeConfig(
        "additional",
        "aplayer_custom_playlist",
        Array<ThemeConfig>
      ) as unknown as Array<unknown>;
      const rawPlaylist = Array.isArray(wrappedPlaylist?.[0])
        ? (wrappedPlaylist[0] as Array<Record<string, string>>)
        : (wrappedPlaylist as Array<Record<string, string>>);
      if (!Array.isArray(rawPlaylist)) {
        return [];
      }
      const defaultCover = resolveDefaultCover();
      return rawPlaylist
        .filter((track) => track && typeof track.url === "string" && track.url.trim().length > 0)
        .map((track) => ({
          name: (track.name || "Untitled").trim(),
          artist: (track.artist || "").trim(),
          url: track.url.trim(),
          cover: (track.cover || defaultCover).trim(),
          lrc: typeof track.lrc === "string" && track.lrc.trim().length > 0 ? track.lrc.trim() : undefined,
        }));
    };

    const isLrcUrl = (value: string): boolean => {
      return /^https?:\/\/|^\//i.test(value);
    };

    const normalizeCustomPlaylistLrc = async (
      tracks: Array<{ name: string; artist: string; url: string; cover: string; lrc?: string }>
    ): Promise<{ tracks: Array<Record<string, any>>; lrcType: number }> => {
      const hasInlineLrc = tracks.some((t) => Boolean(t.lrc && !isLrcUrl(t.lrc)));
      if (!hasInlineLrc) {
        return { tracks, lrcType: 3 };
      }

      const normalizedTracks = await Promise.all(
        tracks.map(async (track) => {
          if (!track.lrc || !isLrcUrl(track.lrc)) {
            return track;
          }
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 6000);
          try {
            const response = await fetch(track.lrc, { signal: controller.signal });
            if (!response.ok) {
              throw new Error(`HTTP ${response.status}`);
            }
            const lrcText = await response.text();
            return { ...track, lrc: lrcText };
          } catch (error) {
            console.warn(`APlayer custom LRC fetch failed (${track.lrc}):`, error);
            return { ...track, lrc: "" };
          } finally {
            window.clearTimeout(timeoutId);
          }
        })
      );
      return { tracks: normalizedTracks, lrcType: 1 };
    };

    const buildMetingHosts = (): string[] => {
      const candidates = [primaryHost, ...backupHostsRaw.split(/\r?\n/)]
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
      return Array.from(new Set(candidates));
    };

    const fetchMetingFromHost = async (host: string): Promise<Array<Record<string, any>>> => {
      const separator = host.includes("?") ? "&" : "?";
      const apiUrl = `${host}${separator}server=${encodeURIComponent(musicServer)}&type=${encodeURIComponent(
        musicType
      )}&id=${encodeURIComponent(musicId)}&r=${Math.random()}`;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 6000);
      try {
        const response = await fetch(apiUrl, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();
        if (!Array.isArray(data) || data.length === 0) {
          throw new Error("Empty Meting playlist");
        }
        return data;
      } finally {
        window.clearTimeout(timeoutId);
      }
    };

    const loadMetingWithFailover = async (): Promise<Array<Record<string, any>>> => {
      const hosts = buildMetingHosts();
      for (const host of hosts) {
        try {
          const tracks = await fetchMetingFromHost(host);
          if (tracks.length > 0) {
            return tracks;
          }
        } catch (error) {
          console.warn(`APlayer Meting host failed (${host}):`, error);
        }
      }
      return [];
    };

    const resolvePlaylist = async (): Promise<{ tracks: Array<Record<string, any>>; lrcType: number }> => {
      if (sourceMode === "custom") {
        const tracks = getCustomPlaylist();
        return normalizeCustomPlaylistLrc(tracks);
      }

      const metingTracks = await loadMetingWithFailover();
      if (metingTracks.length > 0) {
        return { tracks: metingTracks, lrcType: 3 };
      }

      if (sourceMode === "meting_with_fallback") {
        const fallbackTracks = getCustomPlaylist();
        return normalizeCustomPlaylistLrc(fallbackTracks);
      }

      return { tracks: [], lrcType: 3 };
    };

    const createFixedAPlayerElement = () => {
      const existing = document.querySelector<HTMLElement>("#aplayer-float");
      if (existing) {
        return existing;
      }
      const fixedAPlayerElement = document.createElement("div");
      fixedAPlayerElement.id = "aplayer-float";
      fixedAPlayerElement.classList.add("aplayer", "aplayer-float");
      document.body.appendChild(fixedAPlayerElement);
      return fixedAPlayerElement;
    };

    resolvePlaylist()
      .then(async ({ tracks, lrcType }) => {
        if (!Array.isArray(tracks) || tracks.length === 0) {
          return;
        }
        // @ts-ignore
        const module = await import("aplayer");
        await import("aplayer/dist/APlayer.min.css");
        const APlayer = module.default;
        const aplayerElement = createFixedAPlayerElement();
        const configuredVolume = sakura.getThemeConfig("additional", "aplayer_volume", Number)?.valueOf();
        const volume = typeof configuredVolume === "number" && Number.isFinite(configuredVolume) ? configuredVolume : null;
        const fixedAplayerOptions = {
          container: aplayerElement,
          mini: true,
          fixed: true,
          autoplay: sakura.getThemeConfig("additional", "aplayer_autoplay", Boolean)?.valueOf() || false,
          mutex: true,
          lrcType,
          preload: sakura.getThemeConfig("additional", "aplayer_preload", String)?.valueOf() || "auto",
          theme: sakura.getThemeConfig("additional", "aplayer_theme", String)?.valueOf() || "#2980b9",
          loop: "all",
          order: sakura.getThemeConfig("additional", "aplayer_order", String)?.valueOf() || "list",
          volume,
          listFolded: false,
          listMaxHeight: "250px",
          customAudioType: null,
          storageName: "sakura",
          audio: tracks,
        };

        const fixAplayer = new APlayer(fixedAplayerOptions);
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
      })
      .catch((error) => {
        console.error("APlayer initialization error: ", error);
      });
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
