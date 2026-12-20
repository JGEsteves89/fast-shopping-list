import { initializeApp } from 'firebase/app';
import { getAnalytics, logEvent } from 'firebase/analytics';
import { getDatabase, ref, onValue, runTransaction } from 'firebase/database';
import { normalizeData } from '../core/list.mjs';

const firebaseConfig = {
    apiKey: process.env.REACT_APP_API_KEY,
    authDomain: process.env.REACT_APP_AUTH_DOMAIN,
    databaseURL: process.env.REACT_APP_DATABASE_URL,
    projectId: process.env.REACT_APP_PROJECT_ID,
    storageBucket: process.env.REACT_APP_STORAGE_BUCKET,
    messagingSenderId: process.env.REACT_APP_MESSAGING_SENDER_ID,
    appId: process.env.REACT_APP_APP_ID,
    measurementId: process.env.REACT_APP_MEASUREMENT_ID,
};

const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
const database = getDatabase(app);
// REACT_APP_DB_PATH lets a test build use a copy of the list. The real list is 'api'.
const apiRef = ref(database, process.env.REACT_APP_DB_PATH || 'api');
const connectedRef = ref(database, '.info/connected');

logEvent(analytics, 'APP_START');

const api = {
    // Calls onData with the full data now and every time anyone changes it (live update).
    subscribe: (onData) =>
        onValue(
            apiRef,
            (snapshot) => onData(normalizeData(snapshot.val())),
            (error) => console.error(error)
        ),
    // Calls onChange(true/false) when the connection to the server comes or goes.
    onConnection: (onChange) => onValue(connectedRef, (snapshot) => onChange(snapshot.val() === true)),
    // Applies change(data) to the newest server copy, so two people never overwrite each other.
    mutate: (change) => {
        logEvent(analytics, 'POST_DATA_EVENT');
        return runTransaction(apiRef, (current) => change(normalizeData(current)));
    },
};
export default api;
