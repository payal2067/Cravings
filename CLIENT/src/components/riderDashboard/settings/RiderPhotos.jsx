import { useEffect, useMemo, useState } from "react";
import { MdOutlineAddAPhoto } from "react-icons/md";
import { IoMdClose } from "react-icons/io";
import { RiLoader4Fill } from "react-icons/ri";
import api from "../../../config/ApiConfig";
import toast from "react-hot-toast";

const MAX_FILE_SIZE = 1024 * 1024; // 1MB
const MAX_GALLERY_IMAGES = 8;

const RiderPhotos = ({ riderData, setRiderData }) => {
  const [coverImage, setCoverImage] = useState(null);
  const [galleryImages, setGalleryImages] = useState([]);
  const [errors, setErrors] = useState({ cover: "", gallery: "" });
  const [isSavingCover, setIsSavingCover] = useState(false);
  const [isSavingGallery, setIsSavingGallery] = useState(false);

  const coverPreview = useMemo(
    () => (coverImage ? URL.createObjectURL(coverImage) : ""),
    [coverImage],
  );

  const galleryPreviews = useMemo(
    () =>
      galleryImages.map((image) => ({
        file: image,
        url: URL.createObjectURL(image),
        key: `${image.name}-${image.lastModified}`,
      })),
    [galleryImages],
  );

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      galleryPreviews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [galleryPreviews]);

  const handleCoverImageChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) {
      setCoverImage(null);
      setErrors((prev) => ({ ...prev, cover: "" }));
      return;
    }

    if (file.size >= MAX_FILE_SIZE) {
      setCoverImage(null);
      setErrors((prev) => ({
        ...prev,
        cover: "Cover image must be less than 1MB.",
      }));
      event.target.value = "";
      return;
    }

    setCoverImage(file);
    setErrors((prev) => ({ ...prev, cover: "" }));
  };

  const handleGalleryImagesChange = (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const oversized = files.filter((file) => file.size >= MAX_FILE_SIZE);
    if (oversized.length > 0) {
      setErrors((prev) => ({
        ...prev,
        gallery: "Each rider/vehicle image must be less than 1MB.",
      }));
      event.target.value = "";
      return;
    }

    setGalleryImages((prevImages) => {
      const merged = [...prevImages, ...files];
      if (merged.length > MAX_GALLERY_IMAGES) {
        setErrors((prev) => ({
          ...prev,
          gallery: `You can upload up to ${MAX_GALLERY_IMAGES} images only.`,
        }));
        return merged.slice(0, MAX_GALLERY_IMAGES);
      }
      setErrors((prev) => ({ ...prev, gallery: "" }));
      return merged;
    });

    event.target.value = "";
  };

  const removeGalleryImage = (indexToRemove) => {
    setGalleryImages((prev) =>
      prev.filter((_, index) => index !== indexToRemove),
    );
    setErrors((prev) => ({ ...prev, gallery: "" }));
  };

  const handleSaveCoverPhoto = async () => {
    if (!coverImage) {
      toast.error("Please select a cover image to upload.");
      return;
    }

    try {
      setIsSavingCover(true);
      const formData = new FormData();
      formData.append("coverImage", coverImage);
      const res = await api.put("/rider/update-cover-photo", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setCoverImage(null);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update cover photo. Please try again.",
      );
    } finally {
      setIsSavingCover(false);
    }
  };

  const handleSaveRiderImages = async () => {
    if (galleryImages.length === 0) {
      toast.error("Please select at least one image to upload.");
      return;
    }

    try {
      setIsSavingGallery(true);
      const formData = new FormData();
      galleryImages.forEach((img) => {
        formData.append("riderImages", img);
      });
      const res = await api.put("/rider/update-rider-images", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setRiderData(res.data.data);
      sessionStorage.setItem("cravingRider", JSON.stringify(res.data.data));
      toast.success(res.data.message);
      setGalleryImages([]);
    } catch (error) {
      toast.error(
        error.response?.data?.message ||
          "Failed to update rider images. Please try again.",
      );
    } finally {
      setIsSavingGallery(false);
    }
  };

  return (
    <div className="overflow-y-auto h-full p-2">
      <div className="grid grid-cols-1 xl:grid-cols-[360px_1fr] gap-3 items-start">
        {/* Cover Image Card */}
        <div className="bg-(--color-base-100) rounded-xl border border-(--color-secondary)/40 shadow-sm p-4">
          <div className="flex items-center justify-between border-b border-(--color-secondary) pb-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-(--color-primary)">
                Cover Image
              </h3>
              <p className="text-xs text-(--color-secondary)">
                Upload one banner photo under 1MB.
              </p>
            </div>
            <button
              onClick={handleSaveCoverPhoto}
              disabled={!coverImage || isSavingCover}
              className="flex items-center gap-1.5 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded-md text-xs shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSavingCover && <RiLoader4Fill className="animate-spin" />}
              {isSavingCover ? "Saving..." : "Save Cover"}
            </button>
          </div>

          <div className="space-y-3">
            <div className="rounded-xl border border-dashed border-(--color-secondary) bg-(--color-base-100) p-3">
              <label
                htmlFor="riderCoverImage"
                className="inline-flex items-center gap-2 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded-md text-xs cursor-pointer shadow-sm"
              >
                <MdOutlineAddAPhoto className="text-sm" />
                Upload Cover Image
              </label>
              <input
                id="riderCoverImage"
                type="file"
                accept="image/*"
                onChange={handleCoverImageChange}
                className="hidden"
              />
              {errors.cover && (
                <p className="text-xs text-(--color-error) mt-2">
                  {errors.cover}
                </p>
              )}
            </div>

            {coverImage && coverPreview ? (
              <div className="overflow-hidden rounded-xl border border-(--color-secondary) bg-white shadow-sm">
                <div className="relative">
                  <img
                    src={coverPreview}
                    alt="Cover Preview"
                    className="w-full h-56 object-cover"
                  />
                  <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-yellow-400 text-yellow-900">
                    New — Not Saved
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <p className="truncate font-medium">{coverImage.name}</p>
                  <span className="shrink-0 rounded-full bg-(--color-secondary)/20 px-2 py-0.5 text-[11px]">
                    {(coverImage.size / 1024).toFixed(1)} KB
                  </span>
                </div>
              </div>
            ) : riderData?.coverImage?.url ? (
              <div className="overflow-hidden rounded-xl border border-(--color-secondary) bg-white shadow-sm">
                <div className="relative">
                  <img
                    src={riderData.coverImage.url}
                    alt="Current Cover"
                    className="w-full h-56 object-cover"
                  />
                  <span className="absolute top-2 left-2 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-green-400 text-green-900">
                    Current
                  </span>
                </div>
                <p className="px-3 py-2 text-xs text-(--color-secondary)">
                  Upload a new image above to replace this cover.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-(--color-secondary) bg-white px-4 py-8 text-center">
                <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-(--color-primary)/10 text-(--color-primary)">
                  <MdOutlineAddAPhoto className="text-2xl" />
                </div>
                <p className="text-sm font-semibold text-(--color-primary)">
                  No cover selected
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Vehicle / Verification Images Card */}
        <div className="bg-(--color-base-100) rounded-xl border border-(--color-secondary)/40 shadow-sm p-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-(--color-secondary) pb-2 mb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-(--color-primary)">
                  Vehicle & Verification Photos
                </h3>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-(--color-primary)/10 text-(--color-primary) font-medium">
                  {galleryImages.length}/{MAX_GALLERY_IMAGES}
                </span>
              </div>
              <p className="text-xs text-(--color-secondary) mt-0.5">
                Upload up to {MAX_GALLERY_IMAGES} images, each under 1MB.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <label
                htmlFor="riderGalleryImages"
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-xs shadow-sm ${
                  galleryImages.length >= MAX_GALLERY_IMAGES
                    ? "bg-(--color-secondary) text-(--color-secondary-content) cursor-not-allowed"
                    : "bg-(--color-primary) text-(--color-primary-content) cursor-pointer"
                }`}
              >
                <MdOutlineAddAPhoto className="text-sm" />
                Select Photos
              </label>
              <input
                id="riderGalleryImages"
                type="file"
                accept="image/*"
                multiple
                onChange={handleGalleryImagesChange}
                disabled={galleryImages.length >= MAX_GALLERY_IMAGES}
                className="hidden"
              />
              <button
                onClick={handleSaveRiderImages}
                disabled={galleryImages.length === 0 || isSavingGallery}
                className="inline-flex items-center gap-1.5 bg-(--color-primary) text-(--color-primary-content) px-3 py-1.5 rounded-md text-xs shadow-sm disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {isSavingGallery && <RiLoader4Fill className="animate-spin" />}
                {isSavingGallery ? "Saving..." : "Save Images"}
              </button>
            </div>
          </div>

          {errors.gallery && (
            <p className="text-xs text-(--color-error) mb-3">
              {errors.gallery}
            </p>
          )}

          {galleryPreviews.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <p className="col-span-full text-[11px] text-yellow-700 font-medium">
                New images — click &quot;Save Images&quot; to upload.
              </p>
              {galleryPreviews.map((p, index) => (
                <div
                  key={p.key}
                  className="overflow-hidden rounded-xl border border-(--color-secondary) bg-white shadow-sm"
                >
                  <div className="relative">
                    <img
                      src={p.url}
                      alt={`Rider ${index + 1}`}
                      className="h-36 w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(index)}
                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-(--color-error) shadow"
                    >
                      <IoMdClose />
                    </button>
                  </div>
                  <p className="px-2 py-1.5 truncate text-xs font-medium">
                    {p.file.name}
                  </p>
                </div>
              ))}
            </div>
          ) : riderData?.riderImage?.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <p className="col-span-full text-[11px] text-green-700 font-medium">
                Currently saved images. Upload new ones to replace all.
              </p>
              {riderData.riderImage.map((img, index) => (
                <div
                  key={img.publicId || index}
                  className="overflow-hidden rounded-xl border border-(--color-secondary) bg-white shadow-sm"
                >
                  <img
                    src={img.url}
                    alt={`Rider ${index + 1}`}
                    className="h-36 w-full object-cover"
                  />
                  <p className="px-2 py-1.5 text-[11px] text-(--color-secondary)">
                    Image {index + 1}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-(--color-secondary) bg-white px-4 py-10 text-center">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-(--color-primary)/10 text-(--color-primary)">
                <MdOutlineAddAPhoto className="text-2xl" />
              </div>
              <p className="text-sm font-semibold text-(--color-primary)">
                No vehicle or verification photos yet
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default RiderPhotos;
