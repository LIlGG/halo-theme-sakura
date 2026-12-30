import { documentFunction, sakura } from "../main";
import { initializeFocusText } from "../utils/focusText";

export default class Index {
  @documentFunction()
  public registerFocusText() {
    initializeFocusText();
  }

  private noticeEvents?: AbortController;

  /**
   * 清理横向滚动公告绑定的全局监听
   */
  private cleanupNoticeMarquee() {
    if (this.noticeEvents) {
      this.noticeEvents.abort();
      this.noticeEvents = undefined;
    }
  }

  /**
   * 注册首页横向滚动公告栏
   */
  @documentFunction()
  public registerNoticeMarquee() {
    this.cleanupNoticeMarquee();

    const noticeElement = document.querySelector<HTMLElement>(".notice[data-notice-scroll]");
    if (!noticeElement) {
      return;
    }
    if (noticeElement.dataset.noticeScroll === "false") {
      return;
    }
    const viewport = noticeElement.querySelector<HTMLElement>(".notice-viewport");
    const track = noticeElement.querySelector<HTMLElement>(".notice-track");
    const content = noticeElement.querySelector<HTMLElement>(".notice-content");
    if (!viewport || !track || !content) {
      return;
    }

    const baseSeconds = Math.min(60, Math.max(6, Number(noticeElement.dataset.noticeSpeed) || 18));

    const sanitizeCloneForA11y = (clone: HTMLElement) => {
      clone.classList.add("notice-content-clone");
      clone.setAttribute("aria-hidden", "true");
      clone.inert = true;
      clone.removeAttribute("id");
      clone.querySelectorAll<HTMLElement>("[id]").forEach((el) => {
        el.removeAttribute("id");
      });
      clone.querySelectorAll<HTMLElement>("a, button, input, select, textarea, [tabindex]").forEach((el) => {
        el.setAttribute("tabindex", "-1");
      });
    };

    const updateMarquee = () => {
      if (!noticeElement.isConnected) {
        this.cleanupNoticeMarquee();
        return;
      }

      const existingClone = track.querySelector(".notice-content-clone");
      if (existingClone) {
        existingClone.remove();
      }
      noticeElement.classList.remove("is-scrolling");

      noticeElement.classList.add("is-measuring");
      const contentWidth = content.scrollWidth;
      const viewportWidth = viewport.clientWidth;
      noticeElement.classList.remove("is-measuring");

      const byteLength = new TextEncoder().encode(content.textContent?.trim() || "").length;
      const shouldScroll = contentWidth > viewportWidth + 2 || byteLength > 142;
      if (!shouldScroll) {
        return;
      }

      const clone = content.cloneNode(true) as HTMLElement;
      sanitizeCloneForA11y(clone);
      track.appendChild(clone);

      const scale = Math.max(1, contentWidth / Math.max(viewportWidth, 320));
      const duration = Math.round(baseSeconds * Math.min(scale, 2.5) * 10) / 10;
      noticeElement.style.setProperty("--notice-duration", `${duration}s`);
      noticeElement.classList.add("is-scrolling");
    };

    updateMarquee();

    const events = new AbortController();
    this.noticeEvents = events;
    window.addEventListener("resize", updateMarquee, { passive: true, signal: events.signal });
    window.addEventListener(
      "pjax:send",
      () => {
        this.cleanupNoticeMarquee();
      },
      { once: true, signal: events.signal }
    );
  }

  /**
   * 注册下拉箭头功能
   */
  @documentFunction()
  public registerArrowDown() {
    const arrowDownElement = document.querySelector(".headertop-down");
    if (arrowDownElement) {
      import("font-awesome-animation/css/font-awesome-animation.min.css");
    }
    arrowDownElement?.addEventListener("click", () => {
      const contentOffset = document.querySelector(".site-content")?.getBoundingClientRect().top || 0;
      window.scrollTo({
        top: contentOffset + +window.pageYOffset,
        behavior: "smooth",
      });
    });
  }

  /**
   * 注册背景切换事件
   */
  @documentFunction()
  public registerBackgroundChangeEvent() {
    const backgorundElement = document.querySelector(".bg-change-js") as HTMLImageElement;
    if (!backgorundElement) {
      return;
    }
    const appendDefaultParams = backgorundElement.dataset.appendDefaultParams !== "false";
    const hasIdPlaceholder = backgorundElement.dataset.idPlaceholder === "true";
    if (!appendDefaultParams && !hasIdPlaceholder) {
      return;
    }
    const backgroundNextBotton = document.getElementById("bg-next");
    const backgroundPrevBotton = document.getElementById("bg-prev");
    const backgroundLoopSize = (sakura.getThemeConfig("random_image", "rimage_cover_back_num", Number) || 0).valueOf();
    backgroundNextBotton?.addEventListener("click", () => {
      let currIndex = Number(backgorundElement.getAttribute("data-currIndex"));
      if (backgroundLoopSize === 0) {
        currIndex = Math.ceil(Math.random() * 99);
      } else {
        currIndex = (currIndex + 1) % backgroundLoopSize;
      }
      handlerChangeBackground(currIndex);
    });

    backgroundPrevBotton?.addEventListener("click", () => {
      let currIndex = Number(backgorundElement.getAttribute("data-currIndex"));
      if (backgroundLoopSize === 0) {
        currIndex = Math.ceil(Math.random() * 99);
      } else {
        currIndex = (currIndex - 1 + backgroundLoopSize) % backgroundLoopSize;
      }
      handlerChangeBackground(currIndex);
    });
    const handlerChangeBackground = (backageImageIndex: number) => {
      const urlPrefix = backgorundElement.getAttribute("data-url-prefix");
      if (urlPrefix === null) {
        return;
      }
      const customParams = backgorundElement.getAttribute("data-custom-params") || "";
      const resolvedCustomParams = hasIdPlaceholder
        ? customParams.replace(/\{id\}/g, encodeURIComponent(`home-${backageImageIndex}`))
        : customParams;
      const fragment = backgorundElement.getAttribute("data-url-fragment") || "";
      backgorundElement.src = `${urlPrefix}${resolvedCustomParams}${appendDefaultParams ? `&t=${backageImageIndex}` : ""}${fragment}`;
      backgorundElement.setAttribute("data-currIndex", `${backageImageIndex}`);
    };
  }

  private videoPlayer: any = undefined;
  private videoResetTimer?: number;
  private videoLoading = false;
  private videoEvents?: AbortController;

  /**
   * 销毁当前背景视频实例并清理定时器
   */
  private disposeBackgroundVideo() {
    if (this.videoResetTimer !== undefined) {
      window.clearTimeout(this.videoResetTimer);
      this.videoResetTimer = undefined;
    }
    this.videoLoading = false;
    if (this.videoPlayer) {
      try {
        this.videoPlayer.dispose();
      } catch (error) {
        console.error(error);
      }
      this.videoPlayer = undefined;
    }
  }

  /**
   * 清理当前页面绑定的背景视频事件监听器
   */
  private unbindBackgroundVideoEvents() {
    if (this.videoEvents) {
      this.videoEvents.abort();
      this.videoEvents = undefined;
    }
  }

  /**
   * 注册背景视频功能
   */
  @documentFunction()
  public registerBackgroundVideo() {
    this.unbindBackgroundVideoEvents();
    this.disposeBackgroundVideo();

    const videoContainerElement = document.querySelector<HTMLElement>(".video-container");
    if (!videoContainerElement) {
      return;
    }

    const events = new AbortController();
    this.videoEvents = events;
    const listenerOptions = { signal: events.signal };

    const ensureVideoElement = (): HTMLVideoElement => {
      const existingVideo = videoContainerElement.querySelector<HTMLVideoElement>("video");
      if (existingVideo) {
        return existingVideo;
      }
      const videoElement = document.createElement("video");
      videoContainerElement.insertAdjacentElement("afterbegin", videoElement);
      return videoElement;
    };

    ensureVideoElement();
    const videoStatusElement = videoContainerElement.querySelector<HTMLDivElement>(".video-status");
    const focusInfoElement = document.querySelector<HTMLDivElement>(".focusinfo");
    const homeWaveElement = document.querySelector<HTMLDivElement>(".home-wave");
    const videoPlayButtonElement = videoContainerElement.querySelector<HTMLDivElement>(".video-play");
    const videoPauseButtonElement = videoContainerElement.querySelector<HTMLDivElement>(".video-pause");

    const setStatus = (message?: string, visible = true) => {
      if (!videoStatusElement) {
        return;
      }
      if (message !== undefined) {
        videoStatusElement.textContent = message;
      }
      videoStatusElement.style.bottom = visible ? "0" : "-100px";
    };

    const setPlayingUi = (playing: boolean) => {
      if (homeWaveElement) {
        homeWaveElement.style.bottom = playing ? "-100px" : "0";
      }
      if (focusInfoElement) {
        focusInfoElement.style.top = playing ? "-999px" : "0";
      }
      if (videoPlayButtonElement) {
        videoPlayButtonElement.style.display = playing ? "none" : "block";
      }
      if (videoPauseButtonElement) {
        videoPauseButtonElement.style.display = playing ? "block" : "none";
      }
    };

    const safePlay = (player: any) => {
      try {
        Promise.resolve(player.play()).catch((error) => {
          console.error(error);
        });
      } catch (error) {
        console.error(error);
      }
    };

    const resetPlayer = () => {
      setPlayingUi(false);
      setStatus(undefined, false);
      this.disposeBackgroundVideo();
      ensureVideoElement();
    };

    const showFailureStatus = (key: string, fallback: string) => {
      this.disposeBackgroundVideo();
      setPlayingUi(false);
      ensureVideoElement();
      setStatus(sakura.translate(key, fallback), true);
      this.videoResetTimer = window.setTimeout(() => {
        this.videoResetTimer = undefined;
        setStatus(undefined, false);
      }, 2000);
    };

    window.addEventListener(
      "pjax:send",
      () => {
        this.unbindBackgroundVideoEvents();
        this.disposeBackgroundVideo();
      },
      { once: true, signal: events.signal }
    );

    videoPlayButtonElement?.addEventListener(
      "click",
      () => {
        if (this.videoLoading) {
          return;
        }
        if (this.videoResetTimer !== undefined) {
          window.clearTimeout(this.videoResetTimer);
          this.videoResetTimer = undefined;
        }

        const videoUrl = sakura.getThemeConfig("mainScreen", "bgvideo_url", String)?.toString().trim();
        if (!videoUrl) {
          showFailureStatus("home.video.loading_error", "视频载入失败");
          return;
        }

        if (this.videoPlayer) {
          setStatus(undefined, false);
          safePlay(this.videoPlayer);
          return;
        }

        this.videoLoading = true;
        setStatus(sakura.translate("home.video.loading", "正在载入视频 ..."), true);
        import("video.js")
          .then((module: any) => {
            this.videoLoading = false;
            if (!videoContainerElement.isConnected || events.signal.aborted) {
              return;
            }

            const videoElement = ensureVideoElement();
            const player = module.default(videoElement, {
              controls: false,
              controlsBar: false,
              children: ["MediaLoader"],
              autoplay: false,
              preload: "auto",
              muted: false,
              loop: false,
              sources: [
                {
                  src: videoUrl,
                },
              ],
            });
            this.videoPlayer = player;

            player.on("loadeddata", () => {
              setStatus(undefined, false);
              setPlayingUi(true);
              safePlay(player);
            });

            player.on("play", () => {
              setStatus(undefined, false);
              setPlayingUi(true);
            });

            player.on("pause", () => {
              setStatus(sakura.translate("home.video.statu_pause", "已暂停 ..."), true);
              setPlayingUi(false);
            });

            player.on("waiting", () => {
              setStatus(sakura.translate("home.video.statu_waiting", "加载中 ..."), true);
            });

            player.on("canplay", () => {
              setStatus(undefined, false);
            });

            player.on("error", () => {
              showFailureStatus("home.video.statu_error", "视频播放错误");
            });

            player.on("ended", () => {
              resetPlayer();
            });
          })
          .catch((error) => {
            this.videoLoading = false;
            console.error(error);
            showFailureStatus("home.video.loading_error", "视频载入失败");
          });
      },
      listenerOptions
    );

    videoPauseButtonElement?.addEventListener(
      "click",
      () => {
        if (this.videoPlayer) {
          this.videoPlayer.pause();
        }
      },
      listenerOptions
    );
  }
}
