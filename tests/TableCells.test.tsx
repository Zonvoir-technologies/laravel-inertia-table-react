import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Table } from '../src';
import { installTableTestHooks, imageConfig } from './tableTestUtils';

installTableTestHooks();

describe('Table Cells', () => {
  it('renders a single image with cell content', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_images: { name: imageConfig({ rounded: true, alt: 'Ada avatar' }) },
            },
          ],
        }}
      />,
    );

    const image = container.querySelector('[data-test="table-image"]') as HTMLElement;
    expect(image).not.toBeNull();
    expect(image.getAttribute('src')).toBe('/avatars/ada.png');
    expect(image.getAttribute('alt')).toBe('Ada avatar');
    expect(image.className).toContain('size-6');
    expect(image.className).toContain('rounded-full');
    expect(container.textContent).toContain('Ada');
  });

  it('renders multiple images', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_images: {
                name: imageConfig({ url: null, urls: ['/1.png', '/2.png', '/3.png'] }),
              },
            },
          ],
        }}
      />,
    );

    expect(container.querySelectorAll('[data-test="table-image"]')).toHaveLength(3);
  });

  it('renders icons instead of images', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_images: { name: imageConfig({ url: null, icon: 'user' }) },
            },
          ],
        }}
      />,
    );

    expect(container.querySelector('[data-test="table-image-icon"]')).toHaveAttribute('data-icon', 'user');
    expect(container.querySelector('[data-test="table-image"]')).toBeNull();
  });

  it('positions images after content', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_images: { name: imageConfig({ position: 'end' }) },
            },
          ],
        }}
      />,
    );

    expect(container.querySelector('[data-test="table-image-wrapper"]')?.className).toContain('flex-row-reverse');
  });

  it('renders an overflow indicator when image limits hide images', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'name', label: 'Name' }],
          rows: [
            {
              id: 1,
              name: 'Ada',
              _column_images: {
                name: imageConfig({
                  url: null,
                  urls: ['/1.png', '/2.png', '/3.png', '/4.png', '/5.png'],
                  limit: 3,
                }),
              },
            },
          ],
        }}
      />,
    );

    expect(container.querySelectorAll('[data-test="table-image"]')).toHaveLength(3);
    expect(container.querySelector('[data-test="table-image-overflow"]')).toHaveTextContent('+2');
  });

  it('uses custom dimensions instead of size classes', () => {
    const { container } = render(
      <Table
        selectable={false}
        table={{
          name: 'Users',
          columns: [{ attribute: 'avatar', label: 'Avatar', type: 'image' }],
          rows: [
            {
              id: 1,
              avatar: '/avatars/ada.png',
              _column_images: { avatar: imageConfig({ width: 40, height: 24, size: 'extra-large' }) },
            },
          ],
        }}
      />,
    );

    const image = container.querySelector('[data-test="table-image"]') as HTMLImageElement;
    expect(image.style.width).toBe('40px');
    expect(image.style.height).toBe('24px');
    expect(image.className).not.toContain('size-10');
    expect(container.querySelector('tbody td[data-column="avatar"]')?.textContent).not.toContain('/avatars/ada.png');
  });
});
