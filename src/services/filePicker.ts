import {Alert, Platform} from 'react-native';
import {errorCodes, isErrorWithCode, pick, types} from '@react-native-documents/picker';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import type {ImagePickerResponse} from 'react-native-image-picker';

/** A file chosen on the phone, ready to be sent as form data. */
export type PickedFile = {
  uri: string;
  name: string;
  /** MIME type, e.g. application/pdf or image/jpeg. */
  type: string;
  /** Size in bytes, when the phone tells us. */
  size?: number;
};

export type PickOptions = {
  /** Title of the "where from?" question. */
  title?: string;
  /** Largest file allowed, in MB. */
  maxMb?: number;
};

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];

const fromImage = (result: ImagePickerResponse): PickedFile | null => {
  if (result.didCancel) {
    return null;
  }
  if (result.errorCode) {
    throw new Error(
      result.errorCode === 'camera_unavailable'
        ? 'This phone has no camera available.'
        : result.errorCode === 'permission'
        ? 'Allow camera and photo access for Sales Pulse 365 in the phone settings.'
        : result.errorMessage || 'The photo could not be read.',
    );
  }
  const asset = result.assets?.[0];
  if (!asset?.uri) {
    return null;
  }
  return {
    uri: asset.uri,
    name: asset.fileName || 'photo.jpg',
    type: asset.type || 'image/jpeg',
    size: asset.fileSize,
  };
};

// Photos are sent as JPEG, scaled down: a document photo stays readable and uploads quickly.
const PHOTO = {mediaType: 'photo', quality: 0.8, maxWidth: 2000, maxHeight: 2000} as const;

const takePhoto = async (): Promise<PickedFile | null> => fromImage(await launchCamera({...PHOTO, saveToPhotos: false}));

const choosePhoto = async (): Promise<PickedFile | null> =>
  fromImage(await launchImageLibrary({...PHOTO, selectionLimit: 1}));

const chooseFile = async (): Promise<PickedFile | null> => {
  try {
    const [file] = await pick({type: [types.pdf, types.images], mode: 'import'});
    return {
      uri: file.uri,
      name: file.name || 'document',
      type: file.type || 'application/octet-stream',
      size: file.size ?? undefined,
    };
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
      return null;
    }
    throw new Error('The file could not be opened. Please choose another one.');
  }
};

/**
 * Asks where the document should come from (camera, photos or files) and returns the chosen
 * file. Resolves null when the person cancels. Rejects with a message that can be shown as it
 * is when the file is the wrong kind or too large.
 */
export function pickDocument({title = 'Attach a document', maxMb = 10}: PickOptions = {}): Promise<PickedFile | null> {
  return new Promise((resolve, reject) => {
    const run = (source: () => Promise<PickedFile | null>) => () => {
      source()
        .then(file => {
          if (!file) {
            return resolve(null);
          }
          const kind = file.type.toLowerCase();
          const byName = /\.(pdf|jpe?g|png)$/i.test(file.name);
          if (!ALLOWED.includes(kind) && !byName) {
            return reject(new Error('Attach a PDF, JPG or PNG file.'));
          }
          if (file.size && file.size > maxMb * 1024 * 1024) {
            return reject(new Error(`The file is too large. The limit is ${maxMb} MB.`));
          }
          resolve(file);
        })
        .catch(reject);
    };

    Alert.alert(
      title,
      'PDF, JPG or PNG, up to ' + maxMb + ' MB.',
      [
        {text: 'Take a photo', onPress: run(takePhoto)},
        {text: 'Choose a photo', onPress: run(choosePhoto)},
        {text: Platform.OS === 'ios' ? 'Choose from Files (PDF)' : 'Choose a file (PDF)', onPress: run(chooseFile)},
        {text: 'Cancel', style: 'cancel', onPress: () => resolve(null)},
      ],
      {cancelable: true, onDismiss: () => resolve(null)},
    );
  });
}

/**
 * Opens the phone's file chooser for one PDF. Resolves null when the person cancels; rejects
 * with a message that can be shown as it is when the file is not a PDF or is too large.
 */
export async function pickPdf(maxMb = 25): Promise<PickedFile | null> {
  let file: PickedFile | null;
  try {
    const [picked] = await pick({type: [types.pdf], mode: 'import'});
    file = {uri: picked.uri, name: picked.name || 'brochure.pdf', type: picked.type || 'application/pdf', size: picked.size ?? undefined};
  } catch (error) {
    if (isErrorWithCode(error) && error.code === errorCodes.OPERATION_CANCELED) {
      return null;
    }
    throw new Error('The file could not be opened. Please choose another one.');
  }
  if (file.type.toLowerCase() !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    throw new Error('Only PDF files can be uploaded.');
  }
  if (file.size && file.size > maxMb * 1024 * 1024) {
    throw new Error(`The file is too large. The limit is ${maxMb} MB.`);
  }
  return {...file, type: 'application/pdf'};
}
