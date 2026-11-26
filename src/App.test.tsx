import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { App } from './App';
import type { AnalyzeApiResponse } from '../shared/nutrition';

const MOCK_RESPONSE: AnalyzeApiResponse = {
  analyzedAt: '2026-11-26T00:00:00.000Z',
  model: 'gemini-3.8-flash',
  ephemeralNotice: 'Processed in volatile memory only.',
  analysis: {
    isFoodDetected: true,
    identificationConfidence: 'medium',
    uncertaintyNotice: null,
    portionEstimationReasoning: '1 medium ceramic bowl (~250 g cooked oatmeal with berries).',
    estimatedServingSize: '1 medium bowl (~250 g)',
    foodName: 'Oatmeal with Blueberries',
    foodCategory: 'Whole Grain Breakfast',
    caloriesKcal: 265,
    totalCarbohydratesGrams: 46,
    proteinGrams: 8.5,
    totalFatGrams: 4.5,
    glycemicIndex: {
      value: 55,
      category: 'Low',
      sourceType: 'estimated',
      explanation: 'Estimated GI combining rolled oats and fresh blueberries.',
    },
    ingredients: ['Rolled oats', 'Blueberries', 'Water'],
    fiberGrams: 6.2,
    naturalSugarsGrams: 9.4,
    waterContent: null,
    vitamins: ['Vitamin C', 'Vitamin B1'],
    minerals: ['Manganese', 'Magnesium'],
    healthBenefits: ['Soluble beta-glucan fiber supports satiety'],
    nutritionalConcerns: ['Portion toppings like honey are not visible and not included'],
    glycemicLoad: {
      value: 22,
      category: 'High',
      basisNote: 'Calculated from ~40 g net carbs per bowl.',
    },
    bloodSugarImpact: 'Moderate, steady rise softened by soluble oat fiber.',
    estimationDisclaimer: 'AI visual estimate only — not 100% accurate.',
  },
};

describe('NutriScan Live Frontend (Zero-Storage Flow)', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    URL.createObjectURL = vi.fn(() => 'blob:ephemeral-preview');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });

  it('opens camera on Scan Food, analyzes via /api/analyze, displays all results without storage, and clears on New Scan', async () => {
    const localSetItemSpy = vi.spyOn(Storage.prototype, 'setItem');

    // Mock getUserMedia unavailability so fallback file capture renders cleanly
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: undefined,
    });

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify(MOCK_RESPONSE), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    // Mock HTMLImageElement & canvas normalization
    const OriginalImage = globalThis.Image;
    class MockImage {
      naturalWidth = 400;
      naturalHeight = 300;
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      set src(_value: string) {
        queueMicrotask(() => this.onload?.());
      }
    }
    globalThis.Image = MockImage as unknown as typeof Image;

    const getContextSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({
        drawImage: vi.fn(),
        clearRect: vi.fn(),
      } as unknown as CanvasRenderingContext2D);
    const toBlobSpy = vi
      .spyOn(HTMLCanvasElement.prototype, 'toBlob')
      .mockImplementation((cb) => {
        cb(new Blob(['jpeg-bytes'], { type: 'image/jpeg' }));
      });

    try {
      render(<App />);

      // 1. Click Scan Food
      fireEvent.click(screen.getByRole('button', { name: /scan food/i }));

      // 2. Camera screen opens
      expect(
        await screen.findByRole('region', { name: /food camera scanner/i })
      ).toBeInTheDocument();

      // 3. Simulate taking/providing a food image
      const fileInput = screen.getByLabelText(/capture or select food image/i);
      const imageFile = new File(['dummy-image'], 'oats.jpg', { type: 'image/jpeg' });
      fireEvent.change(fileInput, { target: { files: [imageFile] } });

      // 4. Verify nutrition results appear immediately
      await waitFor(() => {
        expect(screen.getByText('Oatmeal with Blueberries')).toBeInTheDocument();
      });

      expect(screen.getByText('Whole Grain Breakfast')).toBeInTheDocument();
      expect(screen.getByText('265 kcal')).toBeInTheDocument();
      expect(screen.getByText('46 g')).toBeInTheDocument();
      expect(screen.getByText('8.5 g')).toBeInTheDocument();
      expect(screen.getByText('4.5 g')).toBeInTheDocument();
      expect(screen.getByText('AI-Estimated GI')).toBeInTheDocument();
      expect(screen.getByText('55')).toBeInTheDocument();
      expect(screen.getByText('Low GI')).toBeInTheDocument();

      // Null waterContent must show "Not estimable", never "0"
      expect(screen.getByText('Not estimable')).toBeInTheDocument();
      expect(screen.getByText('Rolled oats')).toBeInTheDocument();
      expect(screen.getByText('Vitamin C')).toBeInTheDocument();
      expect(screen.getByText('Manganese')).toBeInTheDocument();

      // Zero storage writes
      expect(localSetItemSpy).not.toHaveBeenCalled();
      expect(localStorage.length).toBe(0);
      expect(sessionStorage.length).toBe(0);

      // 5. Start new scan clears results and revokes preview URL
      fireEvent.click(screen.getByRole('button', { name: /scan another food/i }));
      await waitFor(() => {
        expect(screen.queryByText('Oatmeal with Blueberries')).not.toBeInTheDocument();
      });
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:ephemeral-preview');
      expect(
        await screen.findByRole('region', { name: /food camera scanner/i })
      ).toBeInTheDocument();
    } finally {
      globalThis.Image = OriginalImage;
      getContextSpy.mockRestore();
      toBlobSpy.mockRestore();
    }
  });
});
