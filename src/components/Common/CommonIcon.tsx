import { Icon } from '@iconify/react';
import { useTableConfiguration, type TableIcon } from '../../config/tableConfig';

export type CommonIconProps = {
  icon: TableIcon;
  className?: string;
  'aria-hidden'?: boolean | 'true' | 'false';
  'data-icon'?: string;
};

/**
 * Renders an icon from table configuration.
 *
 * String icon names (such as the default `heroicons:*` icons) are fetched at runtime
 * via Iconify (`https://api.iconify.design`). To avoid external network requests or
 * satisfy strict CSP rules, supply React icon components via `configureTable({ icons })`.
 */
export default function CommonIcon({
  icon,
  className,
  ...rest
}: CommonIconProps) {
  const tableConfig = useTableConfiguration();

  const resolvedIcon: TableIcon | null =
    typeof icon !== 'string' ? icon : (tableConfig.icons[icon] ?? icon);

  if (!resolvedIcon) {
    return null;
  }

  if (typeof resolvedIcon !== 'string') {
    const CustomIcon = resolvedIcon;
    return <CustomIcon className={className} {...rest} />;
  }

  return (
    <Icon
      icon={resolvedIcon}
      className={className}
      ssr={false}
      {...rest}
    />
  );
}
