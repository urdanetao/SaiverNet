
import { 
    ControlCaja, 
    MenuCardItem,
    Anulaciones,
    ResumenMediosPago,
    LibroVentas,
    ProductosArancel,
    CargasInventario,
    LibroInventario,
    // DuasFianzas
} from "../index";
import ConsultorPrecios from "../ConsultorPrecios/ConsultorPrecios";
import VentasPeriodo from "../VentasPeriodo/VentasPeriodo";
import VentasConsolidado from "../VentasConsolidado/VentasConsolidado";
import VentasProducto from "../VentasProducto/VentasProducto";
import CierreCaja from "../CierreCaja/CierreCaja";

const mainMenuStyles = {
    width: '100%',
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, 220px)',
    gridAutoRows: '140px',
    justifyContent: 'start',
    alignItems: 'start',
    alignContent: 'start',
    gap: '20px',
};

const MainMenu = ({ addTab, requestLogoutConfirm }) => {
    return (
        <div className="main-menu" style={mainMenuStyles}>
            <MenuCardItem
                titulo="Consultor de Precios"
                descripcion="Consulta los precios de los productos, con y sin impuestos IGTF."
                onClick={() => addTab("Consultor de Precios", <ConsultorPrecios />)}
            />
            <MenuCardItem
                titulo="Control de Caja"
                descripcion="Modulo para el control de caja."
                onClick={() => addTab("Control de Caja", <ControlCaja />)}
            />
            <MenuCardItem
                titulo="Cierre de Caja"
                descripcion="Cierra la caja registradora y genera un informe de cierre."
                onClick={() => addTab("Cierre de Caja", <CierreCaja />)}
            />
            <MenuCardItem
                titulo="Anulaciones"
                descripcion="Genera el reporte de facturas anuladas y devoluciones en un periodo."
                onClick={() => addTab("Anulaciones", <Anulaciones />)}
            />
            <MenuCardItem
                titulo="Resumen de Medios de Pago"
                descripcion="Reporte de facturación agrupado por medios de pago."
                onClick={() => addTab("Resumen de Medios de Pago", <ResumenMediosPago />)}
            />
            <MenuCardItem
                titulo="Libro de Ventas"
                descripcion="Genera el libro de ventas mensual con sus respectivos movimientos."
                onClick={() => addTab("Libro de Ventas", <LibroVentas />)}
            />
            <MenuCardItem
                titulo="Ventas por Periodo"
                descripcion="Genera un PDF con las ventas registradas en el período indicado."
                onClick={() => addTab("Ventas por Periodo", <VentasPeriodo />)}
            />
            <MenuCardItem
                titulo="Ventas Consolidado"
                descripcion="Resumen de ventas por período consolidado por día, incluye montos en Pesos, Dolares, IVA e IGTF."
                onClick={() => addTab("Ventas Consolidado", <VentasConsolidado />)}
            />
            <MenuCardItem
                titulo="Ventas por Producto"
                descripcion="Resumen de ventas por producto, incluye tipo de precio, cantidades, montos en Bolívares y Dólares."
                onClick={() => addTab("Ventas por Producto", <VentasProducto />)}
            />
            <MenuCardItem
                titulo="Productos - Arancel"
                descripcion="Gestion de codigos arancelarios por producto."
                onClick={() => addTab("Productos - Arancel", <ProductosArancel />)}
            />
            <MenuCardItem
                titulo="Cargas de Inventario"
                descripcion="Registro de datos adicionales para cargas de inventario."
                onClick={() => addTab("Cargas de Inventario", <CargasInventario />)}
            />
            <MenuCardItem
                titulo="Libro de Inventario"
                descripcion="Genera el libro de inventario con movimientos y saldos."
                onClick={() => addTab("Libro de Inventario", <LibroInventario />)}
            />
            {/* <MenuCardItem
                titulo="DUAS y Fianzas"
                descripcion="Consolidado de fianzas con detalle de DUAS, facturado y saldos."
                onClick={() => addTab("DUAS y Fianzas", <DuasFianzas />)}
            /> */}
            <MenuCardItem
                titulo="Cerrar Sesión"
                descripcion="Termina la sesión actual y vuelve a la pantalla de inicio de sesión."
                onClick={requestLogoutConfirm}
            />
        </div>
    );
}

export default MainMenu;
