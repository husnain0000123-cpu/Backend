// Imported before anything else by the Netlify function. Values set in Netlify take priority, except NODE_ENV.
process.env.NODE_ENV = 'production';
process.env.STORAGE_DRIVER ||= 'database'; // Functions have no permanent disk.
process.env.MAX_UPLOAD_MB ||= '4'; // Netlify limits the size of a request.
