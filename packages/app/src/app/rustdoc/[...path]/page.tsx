import type { Metadata } from "next";

import { RustdocFrame } from "@/app/_components/rustdoc-frame";
import { rustdocFileUrl } from "@/lib/rustdoc";
import { listRustdocPages, readRustdocHead } from "@/lib/rustdoc-pages";

interface Props {
  params: Promise<{ path: string[] }>;
}

/** Every page rustdoc wrote is prerendered, so any other path is a 404. */
export const dynamicParams = false;

/** Returns every rustdoc page's path for static generation, one segment per array entry. */
export function generateStaticParams() {
  return listRustdocPages().map((path) => ({ path }));
}

/** Generates page metadata from the title and description rustdoc gave the page. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return readRustdocHead((await params).path);
}

/** Renders the API docs' page at `path`, in a frame. */
export default async function RustdocPage({ params }: Props) {
  return <RustdocFrame src={rustdocFileUrl((await params).path)} />;
}
