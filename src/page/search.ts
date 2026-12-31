import { documentFunction, sakura } from "../main";

export default class Search {
  /**
   * 注册搜索框提交事件
   */
  @documentFunction()
  public registerSearchForm() {
    const searchForms = document.querySelectorAll<HTMLFormElement>("form.search-form-inner");
    if (searchForms.length === 0) {
      return;
    }

    searchForms.forEach((searchForm) => {
      if (searchForm.dataset.searchFormBound === "true") {
        return;
      }
      searchForm.dataset.searchFormBound = "true";

      searchForm.addEventListener("submit", (event) => {
        if (!sakura.$pjax) {
          return;
        }
        event.preventDefault();
        const form = event.currentTarget;
        if (!(form instanceof HTMLFormElement)) {
          return;
        }
        const action = form.action;
        const keyword = form.elements.namedItem("keyword");
        if (!(keyword instanceof HTMLInputElement)) {
          return;
        }
        sakura.$pjax.loadUrl(`${action}?${encodeURIComponent(keyword.name)}=${encodeURIComponent(keyword.value)}`);
        sakura.$pjax.refresh();
      });
    });
  }
}
