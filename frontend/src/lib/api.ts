/** نداءات المتصفح. بتعدي على سيرفر Next، وهو اللي بيضيف الـ token. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

const MESSAGES: Record<number, string> = {
  403: 'مالكش صلاحية تعمل التغيير ده.',
  404: 'مش موجود، أو مش بتاعك.',
  409: 'التذكرة اتغيرت من ساعة ما الطلب اتجهز. اطلبه تاني من المساعد.',
  410: 'الطلب ده عدّى عليه 10 دقايق وانتهى. اطلبه تاني من المساعد.',
  429: 'طلبات كتير ورا بعض. استنى دقيقة وجرّب تاني.',
  502: 'المساعد مش قادر يوصل للموديل. راجع المفتاح وسجل الـ backend.',
  503: 'حد الاستخدام المجاني خلص مؤقتًا. استنى دقيقة وجرّب تاني.',
  504: 'الـ backend مش شغال. شغّله بـ npm run start:dev وجرّب تاني.',
};

export async function post<T>(path: string, body: unknown = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/backend${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'الاتصال اتقطع. جرّب تاني.');
  }
  if (response.status === 401) {
    window.location.assign('/login');
    throw new ApiError(401, 'الجلسة انتهت. سجّل دخول تاني.');
  }
  if (!response.ok) {
    throw new ApiError(
      response.status,
      MESSAGES[response.status] ?? 'حصلت مشكلة في السيرفر. راجع السجل.',
    );
  }
  return response.json();
}

export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : 'حصلت مشكلة غير متوقعة.';
