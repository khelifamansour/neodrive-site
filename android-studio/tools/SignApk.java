import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;

import java.io.File;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;

/**
 * Signe un APK (schéma v2 ; minSdk 26 donc v1 inutile) avec une clé PKCS12, puis vérifie la signature.
 * Usage : KS_PASS=... java --add-exports java.base/sun.security.x509=ALL-UNNAMED -cp apksig.jar SignApk.java keystore.p12 alias in.apk out.apk
 * Le mot de passe est lu dans la variable d'environnement KS_PASS (jamais en argument ni affiché).
 */
public class SignApk {
    public static void main(String[] a) throws Exception {
        String pass = System.getenv("KS_PASS");
        if (a.length != 4 || pass == null) { System.err.println("usage: KS_PASS=… SignApk keystore.p12 alias in.apk out.apk"); System.exit(2); }
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (FileInputStream in = new FileInputStream(a[0])) { ks.load(in, pass.toCharArray()); }
        PrivateKey key = (PrivateKey) ks.getKey(a[1], pass.toCharArray());
        X509Certificate cert = (X509Certificate) ks.getCertificate(a[1]);
        ApkSigner.SignerConfig sc = new ApkSigner.SignerConfig.Builder("NEODRIVE", key, Collections.singletonList(cert)).build();
        new ApkSigner.Builder(Collections.singletonList(sc))
                .setInputApk(new File(a[2])).setOutputApk(new File(a[3]))
                .setV1SigningEnabled(false).setV2SigningEnabled(true)
                .build().sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[3])).build().verify();
        System.out.println("verified=" + r.isVerified() + " v1=" + r.isVerifiedUsingV1Scheme() + " v2=" + r.isVerifiedUsingV2Scheme());
        for (ApkVerifier.IssueWithParams e : r.getErrors()) System.out.println("ERROR " + e);
        for (ApkVerifier.IssueWithParams w : r.getWarnings()) System.out.println("WARN " + w);
        System.exit(r.isVerified() ? 0 : 1);
    }
}
