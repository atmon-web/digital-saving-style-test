import { servePublishedProfileImage } from '@/src/features/results/published-profile-image';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  return servePublishedProfileImage(request, path);
}
