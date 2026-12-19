package com.lanegra.bolirana;

import android.content.Context;
import android.content.SharedPreferences;

/** Preferencias guardadas en el aparato. */
public final class Prefs {
    private Prefs() { }

    public static SharedPreferences de(Context c) {
        return c.getSharedPreferences("bolirana", Context.MODE_PRIVATE);
    }
}
