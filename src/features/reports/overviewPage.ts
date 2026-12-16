import type { Show } from '../../model/schema';
import type { OverviewOptions } from '../../store/uiStore';

/** Page size, margins and the running footer for a printed document. */
function pageCss(show: Show, title: string, size: string) {
  const str = (s: string) => `"${s.replace(/[\\"]/g, '\\$&').replace(/\s+/g, ' ')}"`;
  const footer = 'font: 9pt system-ui, sans-serif; color: #52525b;';
  return `@page {
  size: ${size};
  margin: 12mm 12mm 14mm;
  @bottom-left { content: ${str(`${show.meta.name} · ${title}`)}; ${footer} }
  @bottom-right { content: "Made with PatioPyro · Page " counter(page) " of " counter(pages); ${footer} }
}`;
}

export function overviewPageCss(show: Show, options: OverviewOptions) {
  return pageCss(show, 'Show overview', `${options.paper} ${options.orientation}`);
}

/** Wide tables go on landscape pages, in whatever paper size the printer uses. */
export function tablesPageCss(show: Show, title: string) {
  return pageCss(show, title, 'landscape');
}
