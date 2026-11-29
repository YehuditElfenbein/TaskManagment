import { ToastService } from './toast.service';

describe('ToastService', () => {
  let service: ToastService;

  beforeEach(() => {
    jasmine.clock().install();
    service = new ToastService();
  });

  afterEach(() => {
    jasmine.clock().uninstall();
  });

  it('shows a toast and hides it automatically', () => {
    service.success('Team created');
    expect(service.toasts().map((toast) => toast.message)).toEqual(['Team created']);

    jasmine.clock().tick(4001);
    expect(service.toasts()).toEqual([]);
  });

  it('keeps errors on screen longer than success messages', () => {
    service.error('Request failed');
    jasmine.clock().tick(5000);
    expect(service.toasts().length).toBe(1);

    jasmine.clock().tick(3001);
    expect(service.toasts()).toEqual([]);
  });

  it('dismisses a toast on demand', () => {
    service.info('Heads up');
    service.dismiss(service.toasts()[0].id);
    expect(service.toasts()).toEqual([]);
  });

  it('shows an identical message only once', () => {
    service.error('Cannot reach the server');
    service.error('Cannot reach the server');
    expect(service.toasts().length).toBe(1);
  });

  it('limits the number of visible toasts by dropping the oldest', () => {
    ['one', 'two', 'three', 'four', 'five'].forEach((message) => service.info(message));
    expect(service.toasts().map((toast) => toast.message)).toEqual(['two', 'three', 'four', 'five']);
  });
});
