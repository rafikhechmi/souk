import { firstValueFrom } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GeoUtilsService } from '../../../core/services/geo-utils.service';
import { OverpassService } from './overpass.service';

describe('OverpassService', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses a fallback endpoint when the primary Overpass server returns 502', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('Bad Gateway', { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            elements: [
              {
                type: 'node',
                id: 1,
                lat: 36.8065,
                lon: 10.1815,
                tags: { name: 'Pharmacie centrale', amenity: 'pharmacy' },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const service = new OverpassService(new GeoUtilsService());

    await expect(
      firstValueFrom(service.getPlaces({ latitude: 36.8065, longitude: 10.1815 }, 1000)),
    ).resolves.toMatchObject([
      { name: 'Pharmacie centrale', category: 'healthcare', id: 'node/1' },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports an error if every Overpass instance is unavailable', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 }));
    vi.stubGlobal('fetch', fetchMock);
    const service = new OverpassService(new GeoUtilsService());

    await expect(
      firstValueFrom(service.getPlaces({ latitude: 36.8065, longitude: 10.1815 }, 1000)),
    ).rejects.toThrow('OpenStreetMap POI service returned 502');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('tries another endpoint when Overpass responds with XML instead of JSON', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response('<?xml version="1.0"?><osm><remark>overloaded</remark></osm>', {
          status: 200,
          headers: { 'Content-Type': 'application/xml' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ elements: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const service = new OverpassService(new GeoUtilsService());

    await expect(
      firstValueFrom(service.getPlaces({ latitude: 36.8065, longitude: 10.1815 }, 1000)),
    ).resolves.toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('does not expose malformed XML as a JSON parser error when all endpoints fail', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response('<?xml version="1.0"?><osm><remark>overloaded</remark></osm>', {
        status: 200,
        headers: { 'Content-Type': 'application/xml' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const service = new OverpassService(new GeoUtilsService());

    const error = await firstValueFrom(
      service.getPlaces({ latitude: 36.8065, longitude: 10.1815 }, 1000),
    ).then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain('Réponse non JSON reçue');
    expect((error as Error).message).not.toContain('Unexpected token');
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
