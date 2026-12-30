import { documentFunction, sakura } from "../main";
import { Util } from "../utils/util";

interface CategoryDatum {
  name: string;
  count: number;
  link: string;
}

type CategoryViewMode = "radar" | "bars";

const SVG_NS = "http://www.w3.org/2000/svg";

export default class Categories {
  @documentFunction()
  public registerCategories() {
    const categoryChips = document.querySelectorAll<HTMLElement>(".categories-container .chip");
    categoryChips.forEach((chip) => {
      if (!chip.style.backgroundColor) {
        chip.style.backgroundColor = Util.generateColor();
      }
    });
  }

  @documentFunction()
  public registerCategoryRadarChart() {
    const container = document.getElementById("category-echarts");
    if (!container) {
      return;
    }

    const rawData = (window as unknown as { categoryChartData?: CategoryDatum[] }).categoryChartData;
    if (!Array.isArray(rawData) || rawData.length === 0) {
      const card = container.closest<HTMLElement>(".category-show");
      if (card) {
        card.hidden = true;
      }
      return;
    }

    const data = rawData
      .filter((item) => item && typeof item.name === "string")
      .map((item) => ({
        name: item.name,
        count: Number(item.count || 0),
        link: item.link || "",
      }));

    if (data.length === 0) {
      return;
    }

    const canShowRadar = data.length >= 3;
    const isNarrow = window.innerWidth < 520;
    const card = container.closest<HTMLElement>(".category-viz-card");
    const switcher = card?.querySelector<HTMLElement>(".category-viz-switch");
    const tabs = Array.from(card?.querySelectorAll<HTMLButtonElement>(".category-viz-tab") || []);

    let activeView: CategoryViewMode = canShowRadar && !isNarrow ? "radar" : "bars";

    if (switcher) {
      switcher.hidden = !canShowRadar;
    }

    const syncTabs = () => {
      tabs.forEach((tab) => {
        const isActive = tab.dataset.view === activeView;
        tab.classList.toggle("is-active", isActive);
        tab.setAttribute("aria-selected", String(isActive));
      });
    };

    const renderView = () => {
      syncTabs();
      container.replaceChildren();
      if (activeView === "radar" && canShowRadar) {
        container.appendChild(this.buildRadarElement(data));
      } else {
        container.appendChild(this.buildBarsElement(data));
      }
      if (sakura.$pjax) {
        sakura.$pjax.refresh(container);
      }
    };

    tabs.forEach((tab) => {
      if (tab.dataset.tabBound === "true") {
        return;
      }
      tab.dataset.tabBound = "true";
      tab.addEventListener("click", () => {
        const nextView = tab.dataset.view === "bars" ? "bars" : "radar";
        if (nextView === activeView) {
          return;
        }
        activeView = nextView;
        renderView();
      });
    });

    renderView();
  }

  private buildRadarElement(data: CategoryDatum[]): HTMLElement {
    const wrapper = document.createElement("div");
    wrapper.className = "category-radar-wrap";

    const tooltip = document.createElement("div");
    tooltip.className = "category-radar-tooltip";
    tooltip.hidden = true;
    wrapper.appendChild(tooltip);

    const viewSize = 360;
    const cx = viewSize / 2;
    const cy = viewSize / 2;
    const maxRadius = 114;
    const levels = 4;
    const maxCount = Math.max(...data.map((d) => d.count), 1);
    const scaleMax = maxCount <= 4 ? maxCount : Math.ceil(maxCount / 4) * 4;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${viewSize} ${viewSize}`);
    svg.setAttribute("class", "category-radar-svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", sakura.translate("page.categories.radar_title", "文章分类分布"));

    const angleFor = (index: number) => (Math.PI * 2 * index) / data.length - Math.PI / 2;

    // Concentric polygons
    for (let level = 1; level <= levels; level++) {
      const r = (maxRadius * level) / levels;
      const pts = data
        .map((_, i) => {
          const a = angleFor(i);
          return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
        })
        .join(" ");
      const poly = document.createElementNS(SVG_NS, "polygon");
      poly.setAttribute("points", pts);
      poly.setAttribute("class", "radar-grid-ring");
      svg.appendChild(poly);
    }

    // Spokes
    data.forEach((_, i) => {
      const a = angleFor(i);
      const line = document.createElementNS(SVG_NS, "line");
      line.setAttribute("x1", String(cx));
      line.setAttribute("y1", String(cy));
      line.setAttribute("x2", (cx + maxRadius * Math.cos(a)).toFixed(1));
      line.setAttribute("y2", (cy + maxRadius * Math.sin(a)).toFixed(1));
      line.setAttribute("class", "radar-grid-axis");
      svg.appendChild(line);
    });

    // Data polygon
    const dataPoints = data
      .map((item, i) => {
        const a = angleFor(i);
        const r = (maxRadius * item.count) / scaleMax;
        return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
      })
      .join(" ");

    const area = document.createElementNS(SVG_NS, "polygon");
    area.setAttribute("points", dataPoints);
    area.setAttribute("class", "radar-data-area");
    svg.appendChild(area);

    const postsUnit = sakura.translate("page.categories.posts_unit", "篇");
    const showTooltip = (item: CategoryDatum, x: number, y: number) => {
      tooltip.textContent = `${item.name} · ${item.count} ${postsUnit}`;
      tooltip.style.left = `${(x / viewSize) * 100}%`;
      tooltip.style.top = `${(y / viewSize) * 100}%`;
      tooltip.hidden = false;
    };
    const hideTooltip = () => {
      tooltip.hidden = true;
    };

    // Vertices & labels
    const bindInteractiveNavigation = (element: SVGElement, item: CategoryDatum, vx: number, vy: number) => {
      element.addEventListener("pointerenter", () => showTooltip(item, vx, vy));
      element.addEventListener("pointerleave", hideTooltip);
      element.addEventListener("focus", () => showTooltip(item, vx, vy));
      element.addEventListener("blur", hideTooltip);
      if (!item.link) {
        return;
      }
      element.style.cursor = "pointer";
      element.setAttribute("tabindex", "0");
      element.setAttribute("role", "link");
      element.setAttribute("aria-label", `${item.name} · ${item.count} ${postsUnit}`);
      const navigate = () => {
        if (sakura.$pjax) {
          sakura.$pjax.loadUrl(item.link);
        } else {
          window.location.href = item.link;
        }
      };
      element.addEventListener("click", navigate);
      element.addEventListener("keydown", (event: KeyboardEvent) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          navigate();
        }
      });
    };

    data.forEach((item, i) => {
      const a = angleFor(i);
      const vr = (maxRadius * item.count) / scaleMax;
      const vx = cx + vr * Math.cos(a);
      const vy = cy + vr * Math.sin(a);

      const dot = document.createElementNS(SVG_NS, "circle");
      dot.setAttribute("cx", vx.toFixed(1));
      dot.setAttribute("cy", vy.toFixed(1));
      dot.setAttribute("r", "4.5");
      dot.setAttribute("class", "radar-data-dot");
      bindInteractiveNavigation(dot, item, vx, vy);
      svg.appendChild(dot);

      const lr = maxRadius + 24;
      const lx = cx + lr * Math.cos(a);
      const ly = cy + lr * Math.sin(a) + 4;
      const cos = Math.cos(a);
      let anchor = "middle";
      if (cos > 0.25) {
        anchor = "start";
      } else if (cos < -0.25) {
        anchor = "end";
      }

      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("x", lx.toFixed(1));
      label.setAttribute("y", ly.toFixed(1));
      label.setAttribute("text-anchor", anchor);
      label.setAttribute("class", "radar-axis-label");
      label.textContent = item.name.length > 10 ? `${item.name.slice(0, 9)}…` : item.name;
      bindInteractiveNavigation(label, item, vx, vy);
      svg.appendChild(label);
    });

    wrapper.appendChild(svg);
    return wrapper;
  }

  private buildBarsElement(data: CategoryDatum[]): HTMLElement {
    const sorted = [...data].sort((a, b) => b.count - a.count);
    const maxCount = Math.max(...sorted.map((d) => d.count), 1);
    const totalCount = sorted.reduce((sum, item) => sum + item.count, 0);
    const postsUnit = sakura.translate("page.categories.posts_unit", "篇");

    const list = document.createElement("div");
    list.className = "category-bar-list";

    sorted.forEach((item) => {
      const row = document.createElement(item.link ? "a" : "div");
      row.className = "category-bar-row";
      if (item.link && row instanceof HTMLAnchorElement) {
        row.href = item.link;
        row.setAttribute("data-pjax", "");
      }

      const nameEl = document.createElement("span");
      nameEl.className = "category-bar-name";
      nameEl.textContent = item.name;
      nameEl.title = item.name;

      const track = document.createElement("div");
      track.className = "category-bar-track";
      const fill = document.createElement("div");
      fill.className = "category-bar-fill";
      const ratio = item.count > 0 ? Math.max(6, Math.round((item.count / maxCount) * 100)) : 0;
      fill.style.width = `${ratio}%`;
      track.appendChild(fill);

      const meta = document.createElement("span");
      meta.className = "category-bar-meta";
      const percent = totalCount > 0 ? Math.round((item.count / totalCount) * 100) : 0;
      meta.textContent = `${item.count} ${postsUnit} (${percent}%)`;

      row.append(nameEl, track, meta);
      list.appendChild(row);
    });

    return list;
  }
}
