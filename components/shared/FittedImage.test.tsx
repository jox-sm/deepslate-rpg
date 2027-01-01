import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { FittedImage } from './FittedImage';

vi.mock('next/image', () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} data-testid="full-image" />
  ),
}));

const TINY = 'https://supabase.co/storage/v1/object/public/b/games/tiny/cover.webp';
const FULL = 'https://supabase.co/storage/v1/object/public/b/games/cover.webp';

describe('FittedImage', () => {
  it('loads the tiny preview as a CSS background on mount, behind one full image', () => {
    const { container, getByTestId } = render(
      <FittedImage src={FULL} alt="cover" tinyImageUrl={TINY} aspectRatio="16/10" />
    );

    const box = container.firstElementChild as HTMLElement;
    expect(box.style.backgroundImage).toContain('tiny/cover.webp');
    expect(box.style.backgroundSize).toBe('cover');
    expect(getByTestId('full-image').getAttribute('src')).toBe(FULL);
  });

  it('does not add a preview background when no tiny URL is provided', () => {
    const { container } = render(<FittedImage src={FULL} alt="cover" />);
    expect((container.firstElementChild as HTMLElement).style.backgroundImage).toBe('');
  });
});
