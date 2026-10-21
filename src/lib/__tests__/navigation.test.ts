import { formPresentation } from '../navigation';

describe('formPresentation', () => {
  it('uses a sheet on iOS', () => {
    expect(formPresentation('ios')).toBe('modal');
  });

  it('uses a regular pushed screen on Android and web', () => {
    expect(formPresentation('android')).toBe('card');
    expect(formPresentation('web')).toBe('card');
  });
});
