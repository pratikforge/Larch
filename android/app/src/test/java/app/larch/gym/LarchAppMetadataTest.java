package app.larch.gym;

import org.junit.Test;
import static org.junit.Assert.*;

public class LarchAppMetadataTest {
    @Test
    public void applicationIdMatchesExpectedPackage() {
        assertEquals("app.larch.gym", MainActivity.class.getPackage().getName());
    }
}
