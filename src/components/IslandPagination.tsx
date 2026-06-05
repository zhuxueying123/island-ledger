import { Button } from 'animal-island-ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type PaginationItem = number | 'ellipsis';

type IslandPaginationProps = {
  current: number;
  total: number;
  pageSize: number;
  totalItems: number;
  onChange: (page: number) => void;
};

function getPaginationItems(current: number, total: number): PaginationItem[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, index) => index + 1);
  }

  const pages = new Set([1, total, current, current - 1, current + 1]);
  if (current <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }
  if (current >= total - 2) {
    pages.add(total - 1);
    pages.add(total - 2);
    pages.add(total - 3);
  }

  const sortedPages = [...pages]
    .filter((page) => page >= 1 && page <= total)
    .sort((a, b) => a - b);

  return sortedPages.reduce<PaginationItem[]>((items, page, index) => {
    const previous = sortedPages[index - 1];
    if (previous && page - previous > 1) {
      items.push('ellipsis');
    }
    items.push(page);
    return items;
  }, []);
}

export function IslandPagination({
  current,
  total,
  pageSize,
  totalItems,
  onChange,
}: IslandPaginationProps) {
  const pageItems = getPaginationItems(current, total);

  return (
    <nav className="island-pagination" aria-label="流水分页">
      <Button
        icon={<ChevronLeft size={16} />}
        disabled={current <= 1}
        onClick={() => onChange(Math.max(1, current - 1))}
      >
        上一页
      </Button>

      <div className="island-page-strip" aria-label={`第 ${current} 页，共 ${total} 页`}>
        {pageItems.map((item, index) => (
          item === 'ellipsis' ? (
            <span className="island-page-ellipsis" key={`ellipsis-${index}`} aria-hidden>
              ...
            </span>
          ) : (
            <Button
              className="island-page-button"
              key={item}
              type="default"
              size="small"
              aria-current={item === current ? 'page' : undefined}
              onClick={() => onChange(item)}
            >
              {item}
            </Button>
          )
        ))}
      </div>

      <Button
        icon={<ChevronRight size={16} />}
        disabled={current >= total}
        onClick={() => onChange(Math.min(total, current + 1))}
      >
        下一页
      </Button>

      <span className="island-page-summary">
        第 {current} / {total} 页，每页最多 {pageSize} 条，共 {totalItems} 条
      </span>
    </nav>
  );
}
