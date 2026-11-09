package clasepagos;

public class PagoEfectivo extends Pago implements EstrategiaPago {

    /** El ID escolar empieza con 00 y lleva de 4 a 8 digitos mas (6 a 10 en total). Ej.: 001234. */
    private static final String FORMATO_ID_ESCOLAR = "00\\d{4,8}";

    private double montoRecibido;
    private double cambio;
    private String idEscolar;

    public PagoEfectivo() {
    }

    @Override
    public boolean procesar(double monto) {
        if (monto <= 0 || montoRecibido < monto || !esIdEscolarValido(idEscolar)) {
            this.cambio = 0;
            return false;
        }
        this.cambio = montoRecibido - monto;
        return true;
    }

    @Override
    public String tipo() {
        return "EFECTIVO";
    }

    public static boolean esIdEscolarValido(String id) {
        return id != null && id.trim().matches(FORMATO_ID_ESCOLAR);
    }

    public String getIdEscolar() {
        return idEscolar;
    }

    public void setIdEscolar(String idEscolar) {
        this.idEscolar = idEscolar == null ? null : idEscolar.trim();
    }

    public double getMontoRecibido() {
        return montoRecibido;
    }

    public void setMontoRecibido(double montoRecibido) {
        this.montoRecibido = montoRecibido;
    }

    public double getCambio() {
        return cambio;
    }

    public void setCambio(double cambio) {
        this.cambio = cambio;
    }
}
