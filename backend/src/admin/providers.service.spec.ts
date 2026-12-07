import { ProvidersService } from './providers.service.js';

function query(docs: unknown[]) {
  const chain: any = {
    sort: vi.fn(() => chain),
    skip: vi.fn(() => chain),
    limit: vi.fn(() => chain),
    lean: vi.fn(async () => docs),
  };
  return chain;
}

// ACC-15: the admin console lists providers including deactivated ones
describe('ProvidersService.list', () => {
  it('lists hotels with their status, including inactive ones, and searches name or city', async () => {
    const docs = [
      { _id: 'h1', name: 'Grand Palace', city: 'Cairo', country: 'Egypt', status: 'active' },
      { _id: 'h2', name: 'Skyline Suites', city: 'Cairo', country: 'Egypt', status: 'inactive' },
    ];
    const find = vi.fn(() => query(docs));
    const countDocuments = vi.fn(async () => 2);
    const service = new ProvidersService({ models: { Hotel: { find, countDocuments } } } as any);

    const result = await service.list('hotel', 1, 10, 'cai');

    const filter = (find.mock.calls[0] as any[])[0];
    expect(filter.$or).toHaveLength(2);
    expect(filter.status).toBeUndefined();
    expect(result.total).toBe(2);
    expect(result.data).toEqual([
      { id: 'h1', type: 'hotel', name: 'Grand Palace', code: undefined, location: 'Cairo, Egypt', active: true },
      { id: 'h2', type: 'hotel', name: 'Skyline Suites', code: undefined, location: 'Cairo, Egypt', active: false },
    ]);
  });

  it('lists airlines with their code and active flag', async () => {
    const find = vi.fn(() => query([{ _id: 'a1', name: 'EgyptAir', code: 'MS', country: 'Egypt', active: false }]));
    const service = new ProvidersService({
      models: { Airline: { find, countDocuments: vi.fn(async () => 1) } },
    } as any);

    const result = await service.list('airline', 1, 10);

    expect((find.mock.calls[0] as any[])[0]).toEqual({});
    expect(result.data[0]).toMatchObject({ id: 'a1', code: 'MS', location: 'Egypt', active: false });
  });
});
