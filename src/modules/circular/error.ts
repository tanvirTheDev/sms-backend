/** @format */

// ─── Add these entries to your existing handleError ERROR_MAP ─
// in circular.controller.ts or your shared response.ts

// If you use a shared handleError that takes an ERROR_MAP object,
// pass this map from the controller:

export const CIRCULAR_ERROR_MAP: Record<
    string,
    { status: number; message: string }
> = {
    CIRCULAR_NOT_FOUND: {
        status: 404,
        message: "Circular not found",
    },
    INVALID_FILE_TYPE: {
        status: 400,
        message: "Invalid file type. Allowed: PDF, DOC, DOCX, JPG, PNG",
    },
    FILE_TOO_LARGE: {
        status: 400,
        message: "File size must not exceed 5 MB",
    },
};

// ─── In circular.controller.ts, replace handleError(res, err)
// with: handleError(res, err, CIRCULAR_ERROR_MAP)
//
// Your existing handleError signature should be:
//
// export function handleError(
//   res: Response,
//   err: unknown,
//   map: Record<string, { status: number; message: string }> = {},
// ) {
//   if (typeof err === 'string' && map[err]) {
//     return res.status(map[err].status).json({ success: false, message: map[err].message });
//   }
//   console.error(err);
//   return res.status(500).json({ success: false, message: 'Internal server error' });
// }
