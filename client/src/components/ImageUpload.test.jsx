import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import api from '../api';
import ImageUpload from './ImageUpload';

vi.mock('../api', () => ({ default: { post: vi.fn(), delete: vi.fn() } }));

describe('ImageUpload', () => {
  test('rejects unsupported files before making an API request', async () => {
    const { container } = render(<ImageUpload kind="event" onUploaded={vi.fn()} />);
    const input = container.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [new File(['text'], 'notes.txt', { type: 'text/plain' })] } });
    expect(await screen.findByText('Only JPEG, PNG, and WebP images are accepted')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  test('uploads a valid image and reports the returned media', async () => {
    const onUploaded = vi.fn();
    api.post.mockResolvedValue({ data: { url: 'https://cdn.example.test/event.webp', publicId: 'event-1' } });
    const { container } = render(<ImageUpload kind="event" onUploaded={onUploaded} />);
    const input = container.querySelector('input[type="file"]');
    fireEvent.change(input, { target: { files: [new File(['image'], 'event.webp', { type: 'image/webp' })] } });
    await waitFor(() => expect(onUploaded).toHaveBeenCalledWith({ url: 'https://cdn.example.test/event.webp', publicId: 'event-1' }));
    expect(api.post).toHaveBeenCalledWith('/uploads/event', expect.any(FormData), expect.any(Object));
  });
});
