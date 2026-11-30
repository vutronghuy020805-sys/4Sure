import { afterEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ create: vi.fn(), send: vi.fn(), close: vi.fn() }));
vi.mock('nodemailer', () => ({ default: { createTransport: mocks.create } }));
import { sendGmailLogin } from '../gmailSender';
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
describe('Gmail SMTP transport', () => {
  it('uses TLS, the configured sender, and strips App Password spaces', async () => {
    vi.stubEnv('GMAIL_USER','sender@gmail.com'); vi.stubEnv('GMAIL_APP_PASSWORD','abcd efgh ijkl mnop');
    mocks.create.mockReturnValue({ sendMail: mocks.send, close: mocks.close });
    mocks.send.mockResolvedValue({ accepted: ['recipient@example.com'], rejected: [] });
    await sendGmailLogin('recipient@example.com', { subject:'test',text:'test',html:'<p>test</p>' },'event');
    expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ host:'smtp.gmail.com', port:465, secure:true, auth:{user:'sender@gmail.com',pass:'abcdefghijklmnop'} }));
    expect(mocks.send).toHaveBeenCalledWith(expect.objectContaining({ from:{name:'EcomPulse AI',address:'sender@gmail.com'},to:'recipient@example.com',disableFileAccess:true,disableUrlAccess:true }));
    expect(mocks.close).toHaveBeenCalled();
  });
});
