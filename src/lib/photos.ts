// Keep each photo small enough to send an entire ordered set in one request.
export async function preparePhotos(files: File[], room: number) {
  if (files.length > room)
    throw new Error(
      "Add up to 50 photos in total. You have room for " + room + " more.",
    );
  const photos: string[] = [];
  for (const file of files) {
    if (!file.type.startsWith("image/"))
      throw new Error("Please choose image files.");
    const image = await createImageBitmap(file).catch(() => {
      throw new Error("Could not open " + file.name + ". Try a JPEG or PNG.");
    });
    try {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 960 / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      let data = "";
      for (const quality of [0.88, 0.75, 0.6, 0.45, 0.32]) {
        data = canvas.toDataURL("image/jpeg", quality);
        if (data.length < 300000) break;
      }
      photos.push(data);
    } finally {
      image.close();
    }
  }
  return photos;
}

// Store references only when the visitor explicitly saves a draft.
export async function draftPhotos(
  id: string,
  write?: string[] | null,
): Promise<string[]> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("seven-photos", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result,
        tx = db.transaction(
          "photos",
          write === undefined ? "readonly" : "readwrite",
        ),
        store = tx.objectStore("photos");
      const op =
        write === undefined
          ? store.get(id)
          : write === null
            ? store.delete(id)
            : store.put(write, id);
      tx.oncomplete = () => {
        db.close();
        resolve(write === undefined ? op.result || [] : []);
      };
      tx.onabort = () => {
        db.close();
        reject(tx.error);
      };
    };
  });
}
