import type { CSSProperties, ReactNode } from 'react';
import { twMerge } from 'tailwind-merge';
import type { ImageConfig, TableCellValue, TableColumn, TableRow } from '../../types/table';
import CommonIcon from '../Common/CommonIcon';
import { safeImageUrl } from '../../helpers/safeUrl';
import { columnKey } from '../../helpers/tableHelpers';

export type ImageColumnProps = {
  column: TableColumn;
  row: TableRow;
  image?: ImageConfig | null;
  showContent?: boolean;
  children?: ReactNode;
};

const sizeClasses: Record<ImageConfig['size'], string> = {
  small: 'size-4',
  medium: 'size-6',
  large: 'size-8',
  'extra-large': 'size-10',
};

export default function ImageColumn({
  column,
  row,
  image: imageProp = null,
  showContent = false,
  children,
}: ImageColumnProps) {
  const columnAttr = columnKey(column);
  const value = row[columnAttr] as TableCellValue;

  const image: ImageConfig | null = imageProp
    ? imageProp
    : column.type === 'image' && typeof value === 'string' && value.trim() !== ''
      ? {
          url: value,
          urls: [],
          icon: null,
          size: 'medium',
          width: null,
          height: null,
          rounded: false,
          position: 'start',
          class: '',
          alt: '',
          title: '',
          limit: null,
        }
      : null;

  if (!image) {
    return showContent ? <span>{children}</span> : null;
  }

  const imageUrls: string[] = image.icon
    ? []
    : (image.urls.length > 0 ? image.urls : image.url ? [image.url] : []).flatMap(
        (url: string): string[] => {
          const safe = safeImageUrl(url);
          return safe ? [safe] : [];
        },
      );

  const visibleUrls: string[] =
    image.limit === null || image.limit === undefined
      ? imageUrls
      : imageUrls.slice(0, Math.max(0, image.limit));

  const overflowCount: number = Math.max(0, imageUrls.length - visibleUrls.length);
  const hasCustomDimensions: boolean = image.width !== null || image.height !== null;

  const mediaClasses: string = twMerge([
    'inline-flex shrink-0 items-center justify-center bg-slate-100 object-cover text-xs font-medium text-slate-700',
    !hasCustomDimensions ? sizeClasses[image.size] : '',
    image.rounded ? 'rounded-full' : 'rounded',
    image.class ?? '',
  ].filter(Boolean).join(' '));

  const mediaStyle: CSSProperties = {
    width: image.width !== null && image.width !== undefined ? `${image.width}px` : undefined,
    height: image.height !== null && image.height !== undefined ? `${image.height}px` : undefined,
  };

  const wrapperClasses: string = twMerge([
    'inline-flex min-w-0 items-center gap-2 align-middle',
    image.position === 'end' ? 'flex-row-reverse' : '',
  ].filter(Boolean).join(' '));

  return (
    <span className={wrapperClasses} data-test="table-image-wrapper">
      {image.icon ? (
        <span
          className={twMerge(
            'inline-flex shrink-0 items-center justify-center bg-slate-100 text-slate-500',
            image.width == null && image.height == null ? sizeClasses[image.size ?? 'medium'] : '',
            'rounded-full',
            image.class ?? '',
          )}
          style={mediaStyle}
          title={image.title || undefined}
          data-icon={image.icon}
          data-test="table-image-icon"
        >
          <CommonIcon icon={image.icon} className="size-3/4" />
        </span>
      ) : imageUrls.length > 0 ? (
        <span className="inline-flex shrink-0 items-center -space-x-1.5" data-test="table-image-list">
          {visibleUrls.map((url, index) => (
            <img
              key={`${url}-${index}`}
              src={url}
              alt={image.alt}
              title={image.title || undefined}
              className={mediaClasses}
              style={mediaStyle}
              data-test="table-image"
            />
          ))}
          {overflowCount > 0 ? (
            <span
              className={mediaClasses}
              style={mediaStyle}
              data-test="table-image-overflow"
            >
              +{overflowCount}
            </span>
          ) : null}
        </span>
      ) : null}

      {showContent ? <span className="min-w-0">{children}</span> : null}
    </span>
  );
}
