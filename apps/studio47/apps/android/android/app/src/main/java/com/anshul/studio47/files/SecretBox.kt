package com.anshul.studio47.files

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Small secret store: values are AES-256-GCM encrypted with a non-exportable key in the
 * Android Keystore; only the ciphertext (iv || ct, base64) lives in SharedPreferences.
 * Used for the user's Claude API key. Excluded from cloud backup and device transfer (allowBackup=false + res/xml/data_extraction_rules.xml).
 */
class SecretBox(context: Context) {
    private val prefs = context.getSharedPreferences("s47_secrets", Context.MODE_PRIVATE)
    private val alias = "s47-secrets-v1"

    @Synchronized
    private fun key(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getEntry(alias, null) as? KeyStore.SecretKeyEntry)?.let { return it.secretKey }
        val gen = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore")
        gen.init(
            KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .build()
        )
        return gen.generateKey()
    }

    @Synchronized
    fun set(name: String, value: String) {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, key())
        c.updateAAD(name.toByteArray())
        val ct = c.doFinal(value.toByteArray(Charsets.UTF_8))
        val iv = c.iv
        val blob = ByteArray(1 + iv.size + ct.size)
        blob[0] = iv.size.toByte()
        System.arraycopy(iv, 0, blob, 1, iv.size)
        System.arraycopy(ct, 0, blob, 1 + iv.size, ct.size)
        // commit (not apply): the value must be on disk before JS is told it was saved
        if (!prefs.edit().putString(name, Base64.encodeToString(blob, Base64.NO_WRAP)).commit()) throw java.io.IOException("secret not saved")
    }

    fun get(name: String): String? {
        val b64 = prefs.getString(name, null) ?: return null
        return try {
            val blob = Base64.decode(b64, Base64.NO_WRAP)
            val ivLen = blob[0].toInt()
            val c = Cipher.getInstance("AES/GCM/NoPadding")
            c.init(Cipher.DECRYPT_MODE, key(), GCMParameterSpec(128, blob, 1, ivLen))
            c.updateAAD(name.toByteArray())
            String(c.doFinal(blob, 1 + ivLen, blob.size - 1 - ivLen), Charsets.UTF_8)
        } catch (e: javax.crypto.AEADBadTagException) {
            // key lost/replaced (e.g. data moved to a new device): the value can never be read again
            prefs.edit().remove(name).apply()
            null
        } catch (e: android.security.keystore.KeyPermanentlyInvalidatedException) {
            prefs.edit().remove(name).apply()
            null
        } catch (e: IllegalArgumentException) {
            // corrupt base64 / blob
            prefs.edit().remove(name).apply()
            null
        }
        // any other (possibly transient) Keystore error propagates: the secret is kept
    }

    fun delete(name: String) { prefs.edit().remove(name).apply() }
    fun has(name: String): Boolean = prefs.contains(name)
}
