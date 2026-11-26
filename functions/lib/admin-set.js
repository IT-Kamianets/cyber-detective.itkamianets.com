"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const admin = __importStar(require("firebase-admin"));
async function main() {
    if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        console.error('Помилка: Цей скрипт дозволено запускати лише з увімкненим емулятором (FIREBASE_AUTH_EMULATOR_HOST).');
        process.exit(1);
    }
    const email = process.argv[2];
    if (!email) {
        console.error('Використання: npm run admin:set -- <email>');
        process.exit(1);
    }
    if (!admin.apps.length) {
        admin.initializeApp({ projectId: 'demo-cyber-detective' });
    }
    try {
        const user = await admin.auth().getUserByEmail(email);
        await admin.auth().setCustomUserClaims(user.uid, { admin: true });
        console.log(`✅ Права адміністратора (admin: true) успішно надано користувачу ${user.uid} (${email})`);
        process.exit(0);
    }
    catch (err) {
        const message = err?.message || String(err);
        console.error(`❌ Не вдалося надати права адміністратора для ${email}:`, message);
        process.exit(1);
    }
}
main();
//# sourceMappingURL=admin-set.js.map