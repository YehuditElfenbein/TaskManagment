import { firstValueFrom, of } from 'rxjs';
import { UnexpectedResponseError } from './http-error';
import { requireArray, requireEntity } from './response-guards';

describe('response guards', () => {
  it('requireArray passes arrays through', async () => {
    await expectAsync(firstValueFrom(of([1, 2]).pipe(requireArray<number>()))).toBeResolvedTo([1, 2]);
  });

  it('requireArray rejects anything else', async () => {
    for (const body of [null, {}, 'text', 3]) {
      await expectAsync(firstValueFrom(of(body).pipe(requireArray()))).toBeRejectedWithError(
        UnexpectedResponseError,
      );
    }
  });

  it('requireEntity passes objects with a numeric id', async () => {
    const entity = { id: 7, name: 'Core' };
    await expectAsync(firstValueFrom(of(entity).pipe(requireEntity<typeof entity>()))).toBeResolvedTo(entity);
  });

  it('requireEntity rejects bodies without a numeric id', async () => {
    for (const body of [null, [], { id: '7' }, { name: 'Core' }, 'text']) {
      await expectAsync(firstValueFrom(of(body).pipe(requireEntity()))).toBeRejectedWithError(
        UnexpectedResponseError,
      );
    }
  });
});
