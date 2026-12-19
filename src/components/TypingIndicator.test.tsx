import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TypingIndicator } from './AIChat';

describe('TypingIndicator', () => {
  it('announces a thinking status with a Bangla label for screen readers', () => {
    render(<TypingIndicator />);
    const status = screen.getByRole('status');
    expect(status).toHaveAttribute('aria-label', expect.stringContaining('Thinking'));
    expect(status).toHaveAttribute('aria-label', expect.stringContaining('চিন্তা করছি'));
  });

  it('stops animating when reduced motion is requested', () => {
    const { container } = render(<TypingIndicator />);
    const dots = container.querySelectorAll('[aria-hidden="true"]');
    expect(dots).toHaveLength(3);
    dots.forEach((d) => expect(d.className).toContain('motion-reduce:animate-none'));
  });
});
