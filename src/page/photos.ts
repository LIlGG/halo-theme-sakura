import { documentFunction, sakura } from "../main";

export default class Photos {
  /**
   * 注册经典布局相册，暂时未找到 vanilla js 的版本，暂不实现。
   *
   * @see http://miromannino.github.io/Justified-Gallery
   */
  @documentFunction(false)
  public registerJustifyLayout() {}

  /**
   * 注册瀑布流布局相册
   *
   * @see https://isotope.metafizzy.co/
   */
  @documentFunction()
  public registerMasonryLayout() {
    const masonryContainerElement = document.querySelector<HTMLElement>(".masonry-container");
    if (!masonryContainerElement || masonryContainerElement.dataset.masonryBound === "true") {
      return;
    }
    masonryContainerElement.dataset.masonryBound = "true";

    const galleryElement = masonryContainerElement.querySelector<HTMLElement>(".gallery");
    if (!galleryElement) {
      return;
    }
    // @ts-ignore
    import("isotope-layout").then((module) => {
      const galleryLayout = new module.default(galleryElement, {
        layoutMode: "masonry",
        masonry: {
          gutter: 10,
        },
        itemSelector: ".gallery-item",
      });

      const scheduleLayout = () => {
        galleryLayout.layout();
      };

      galleryElement.querySelectorAll<HTMLImageElement>("img.lazyload").forEach((img) => {
        if (img.complete) {
          scheduleLayout();
        }
        img.addEventListener("load", scheduleLayout);
        img.addEventListener("lazyloaded", scheduleLayout);
      });

      galleryLayout.once("layoutComplete", function () {
        masonryContainerElement.querySelector(".photos-content")?.classList.remove("loading");
      });

      // 过滤
      const galleryFilterbarElement = masonryContainerElement.querySelector("#gallery-filter");
      const galleryFilterbarItemsElement = galleryFilterbarElement?.querySelectorAll<HTMLElement>("li span");
      const defaultGroup = sakura.getThemeConfig("photos", "default_group", String)?.valueOf();
      galleryFilterbarItemsElement?.forEach((hrefElement) => {
        const filter = hrefElement.getAttribute("data-filter");

        // 默认分组
        if (defaultGroup && filter === `.${defaultGroup}`) {
          galleryFilterbarItemsElement[0]?.classList.remove("active");
          hrefElement.classList.add("active");
          galleryLayout.arrange({
            filter: filter,
          });
        }

        hrefElement.addEventListener("click", (event) => {
          event.preventDefault();
          if (hrefElement.classList.contains("active")) {
            return;
          }
          galleryFilterbarItemsElement.forEach((item) => {
            item.classList.remove("active");
          });
          hrefElement.classList.add("active");
          galleryLayout.arrange({
            filter: filter,
          });
        });
      });

      const gridChangeElements = masonryContainerElement.querySelectorAll<HTMLElement>("#grid-changer span");
      gridChangeElements.forEach((gridChangeElement) => {
        gridChangeElement.addEventListener("click", () => {
          const targetCol = gridChangeElement.getAttribute("data-col");
          if (!targetCol) {
            return;
          }
          gridChangeElements.forEach((item) => {
            item.classList.remove("active");
          });
          gridChangeElement.classList.add("active");
          galleryElement.querySelectorAll<HTMLElement>(".gallery-item").forEach((item) => {
            const colClasses = Array.from(item.classList).filter((className) => className.startsWith("col-"));
            colClasses.forEach((className) => {
              item.classList.remove(className);
            });
            item.classList.add(`col-${targetCol}`);
          });

          galleryLayout.layout();
        });
      });
    });
  }
}
