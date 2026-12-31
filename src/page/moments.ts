import { documentFunction, sakura } from "../main";
import { HaloApi } from "../utils/haloApi";

export default class Moments {
  /**
   * 注册 moment 列表分页加载事件
   *
   * @description: Register moment list pagination event
   */
  @documentFunction()
  public registerMomentListPagination() {
    const paginationElement = document.getElementById("moment-list-pagination");
    if (!paginationElement) {
      return;
    }
    const listPaginationLinkElement = paginationElement.querySelector<HTMLAnchorElement>("a");
    if (!listPaginationLinkElement || listPaginationLinkElement.dataset.paginationBound === "true") {
      return;
    }
    listPaginationLinkElement.dataset.paginationBound = "true";

    listPaginationLinkElement.addEventListener("click", (event) => {
      event.preventDefault();
      const momentContainerElement = document.querySelector<HTMLElement>(".moments-container .moments-inner");
      if (!momentContainerElement) {
        return;
      }
      const targetElement = listPaginationLinkElement;
      if (targetElement.classList.contains("loading")) {
        return;
      }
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
          const momentNewContainerElement = doc.querySelector<HTMLElement>(".moments-container .moments-inner");
          const appendedItems: HTMLElement[] = [];
          if (momentNewContainerElement) {
            const momentListNewElements = momentNewContainerElement.querySelectorAll<HTMLElement>(".moments-item");
            momentListNewElements.forEach((element) => {
              momentContainerElement.appendChild(element);
              appendedItems.push(element);
              // 重新执行 Halo 评论组件初始化
              const commentScriptElement = element.querySelector<HTMLScriptElement>(".comment-box .comment script:last-of-type");
              if (commentScriptElement) {
                const code =
                  commentScriptElement.text ||
                  commentScriptElement.textContent ||
                  commentScriptElement.innerHTML ||
                  "";
                const parent = commentScriptElement.parentNode;
                if (parent) {
                  parent.removeChild(commentScriptElement);
                  const script = document.createElement("script");
                  script.type = "text/javascript";
                  script.appendChild(document.createTextNode(code));
                  parent.appendChild(script);
                }
              }
            });
          }

          const nextPaginationElement = doc.querySelector<HTMLAnchorElement>("#moment-list-pagination a");
          if (nextPaginationElement) {
            targetElement.href = nextPaginationElement.href;
          } else {
            paginationElement.innerHTML = "";
          }

          appendedItems.forEach((item) => {
            this.registerMomentItemLike(item);
            this.registerMomentItemComment(item);
            this.enhanceMomentFancybox(item);
            if (sakura.$pjax) {
              sakura.$pjax.refresh(item);
            }
          });
        })
        .catch((error) => {
          console.error(error);
        })
        .finally(() => {
          targetElement.classList.remove("loading");
          targetElement.textContent = sakura.translate("page.moments.loadmore", "加载更多...");
          if (sakura.$localize) {
            sakura.$localize(".moments-inner");
          }
        });
    });
  }

  private enhanceMomentFancybox(itemElement: HTMLElement) {
    const contentElements = itemElement.querySelectorAll<HTMLElement>(".fancybox-content");
    if (contentElements.length === 0) {
      return;
    }
    import("@fancyapps/ui").then(async (module) => {
      await import("@fancyapps/ui/dist/fancybox/fancybox.css");
      contentElements.forEach((contentElement) => {
        const images = contentElement.querySelectorAll<HTMLElement>("img:not(.avatar)");
        images.forEach((img) => {
          if (img.closest("a")) {
            return;
          }
          const wrapper = document.createElement("a");
          wrapper.setAttribute("data-fancybox", "gallery");
          wrapper.setAttribute("href", img.getAttribute("data-src") || img.getAttribute("src") || "");
          wrapper.classList.add("image-wrapper");
          img.parentNode?.insertBefore(wrapper, img);
          img.classList.add("gallery");
          wrapper.appendChild(img);
        });
        module.Fancybox.bind(contentElement, '[data-fancybox="gallery"]');
      });
    });
  }

  /**
   * 注册 moment 子项功能，需保证每个子项只会执行一次
   *
   * @description: Register moment item function, ensure that each item will only be executed once
   * @param containerElement
   */
  @documentFunction()
  public registerMomentItem(containerElement?: HTMLElement) {
    const momentContainerElement = containerElement || document.querySelector<HTMLElement>(".moments-container .moments-inner");
    if (!momentContainerElement) {
      return;
    }
    const momentItemElements = momentContainerElement.querySelectorAll<HTMLElement>(".moments-item");
    if (momentItemElements.length <= 0) {
      return;
    }

    momentItemElements.forEach((momentItemElement) => {
      this.registerMomentItemLike(momentItemElement);
      this.registerMomentItemComment(momentItemElement);
    });
  }

  private readLikedIds(): string[] {
    try {
      const parsed = JSON.parse(localStorage.getItem("momentlikedIds") || "[]");
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private registerMomentItemLike(itemElement: HTMLElement) {
    const likeButtonElement = itemElement.querySelector<HTMLElement>(".moment-tools .moment-like");
    if (!likeButtonElement || likeButtonElement.dataset.likeBound === "true") {
      return;
    }
    likeButtonElement.dataset.likeBound = "true";

    const likedIds = this.readLikedIds();
    const momentName = itemElement.getAttribute("data-name") || "";
    if (!momentName) {
      return;
    }
    if (likedIds.includes(momentName)) {
      likeButtonElement.classList.add("on");
      return;
    }

    let pending = false;
    likeButtonElement.addEventListener("click", () => {
      if (pending || likeButtonElement.classList.contains("on")) {
        return;
      }
      pending = true;
      let upvoteCount = Number(likeButtonElement.getAttribute("data-links") || "0");
      HaloApi.like("moment.halo.run", "moments", momentName)
        .then((response) => {
          if (!response) {
            return;
          }
          upvoteCount += 1;
          const latestLikedIds = this.readLikedIds();
          if (!latestLikedIds.includes(momentName)) {
            latestLikedIds.push(momentName);
          }
          likeButtonElement.classList.add("on");
          likeButtonElement.setAttribute("data-links", upvoteCount.toString());
          const likeTitleElement = likeButtonElement.querySelector(".moment-like-text");
          if (likeTitleElement) {
            likeTitleElement.textContent = upvoteCount.toString();
          }
          localStorage.setItem("momentlikedIds", JSON.stringify(latestLikedIds));
        })
        .catch((error) => {
          console.error(error);
        })
        .finally(() => {
          pending = false;
        });
    });
  }

  private registerMomentItemComment(itemElement: HTMLElement) {
    const commentButtonElement = itemElement.querySelector<HTMLElement>(".moment-tools .comment-js");
    if (!commentButtonElement || commentButtonElement.dataset.commentBound === "true") {
      return;
    }
    commentButtonElement.dataset.commentBound = "true";

    commentButtonElement.addEventListener("click", () => {
      const commentBoxElement = itemElement.querySelector(".comment-box");
      commentBoxElement?.classList.toggle("is-show");
    });
  }
}
