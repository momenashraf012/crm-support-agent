/** بيرفض أي طلب جاي من موقع تاني، عشان محدش ينفذ حاجة باسم المستخدم من بره. */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin || !URL.canParse(origin)) return false;
  return new URL(origin).host === request.headers.get('host');
}

export const problem = (status: number, message: string) =>
  Response.json({ message }, { status });
