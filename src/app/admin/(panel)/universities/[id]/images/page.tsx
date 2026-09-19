import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { can, isStaff } from "@/lib/auth/permissions";
import { getSignedInUser } from "@/lib/auth/session";
import { getUniversityForAdmin } from "@/lib/catalogue/admin-universities";
import { getUniversityImagesForAdmin } from "@/lib/catalogue/admin-university-images";

import { ImagesEditor } from "./images-editor";

export const metadata: Metadata = { title: "Images" };

/** The university's logo and photos. */
export default async function UniversityImagesPage({
  params,
}: PageProps<"/admin/universities/[id]/images">) {
  const user = await getSignedInUser();
  if (!user || !isStaff(user.role) || !can(user.role, "content.write")) {
    notFound();
  }

  const { id } = await params;
  const university = await getUniversityForAdmin(id);
  if (!university) notFound();
  const { logo, photos } = await getUniversityImagesForAdmin(id);

  return (
    <div className="grid gap-4">
      <p className="text-sm text-gray-600">
        Every upload is resized and saved as WebP in three sizes, with its
        camera and location details removed, so pages stay quick on phones.
      </p>
      <ImagesEditor
        universityId={id}
        universityName={university.name}
        logo={logo}
        photos={photos}
      />
    </div>
  );
}
