import { getApplications, open, showToast, Toast } from "@raycast/api";

// The direct download build and the Setapp build use different bundle IDs.
const COMPRESTO_BUNDLE_IDS = ["com.hieudinh.CompressX", "com.hieudinh.Compresto-setapp"];

export const isComprestoInstalled = async (): Promise<boolean> => {
  const applications = await getApplications();
  return applications.some(({ bundleId }) => bundleId !== undefined && COMPRESTO_BUNDLE_IDS.includes(bundleId));
};

export const checkComprestoInstallation = async (): Promise<boolean> => {
  const isInstalled = await isComprestoInstalled();
  if (isInstalled) return true;

  await showToast({
    style: Toast.Style.Failure,
    title: "Compresto is not installed",
    message: "Install it from https://compresto.app",
    primaryAction: {
      title: "Go to compresto.app",
      onAction: (toast) => {
        open("https://compresto.app");
        toast.hide();
      },
    },
  });
  return false;
};
