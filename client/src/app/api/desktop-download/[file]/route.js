import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';

const RELEASES_DIR = path.join(process.cwd(), 'desktop-releases');

export async function GET(_request, { params }) {
  const { file } = await params;
  const safeName = path.basename(file || '');

  if (!safeName || !/\.(exe|dmg|AppImage)$/i.test(safeName)) {
    return NextResponse.json({ error: 'Invalid installer file' }, { status: 400 });
  }

  const filePath = path.join(RELEASES_DIR, safeName);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Installer not found' }, { status: 404 });
  }

  const stat = fs.statSync(filePath);
  const stream = fs.createReadStream(filePath);

  return new NextResponse(stream, {
    status: 200,
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${safeName}"`,
      'Content-Length': String(stat.size),
    },
  });
}
