# -*- coding: utf-8 -*-
import os
import base64
import hashlib
import uuid
import datetime
import requests
import xml.etree.ElementTree as ET
from lxml import etree
from security import safe_xml_parser
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography import x509
from cryptography.hazmat.primitives.serialization import pkcs12
import time
import random
import re

# =============================================================================
# 1. GENERADOR DE CLAVE DE ACCESO CON MÓDULO 11 CORREGIDO
# =============================================================================

class GeneradorClaveAcceso:
    def __init__(self):
        self.tipos_comprobante = {
            'FACTURA': '01',
            'LIQUIDACION_COMPRA': '03', 
            'NOTA_CREDITO': '04',
            'NOTA_DEBITO': '05',
            'GUIA_REMISION': '06',
            'COMPROBANTE_RETENCION': '07'
        }
    
    def calcular_modulo11(self, cadena):
        """
        Calcula el dígito verificador usando módulo 11 - IMPLEMENTACIÓN CORREGIDA
        """
        try:
            # Verificar que la cadena sea numérica
            if not cadena.isdigit():
                raise ValueError("La cadena debe contener solo dígitos numéricos")
            
            # Factores para módulo 11 (comenzando desde 2, de derecha a izquierda)
            factores = [2, 3, 4, 5, 6, 7]
            suma = 0
            factor_index = 0
            
            # Recorrer la cadena de DERECHA A IZQUIERDA
            for i in range(len(cadena)-1, -1, -1):
                digito = int(cadena[i])
                factor = factores[factor_index]
                suma += digito * factor
                
                # Rotar factores
                factor_index = (factor_index + 1) % len(factores)
            
            # Calcular módulo 11
            mod11 = suma % 11
            digito_verificador = 11 - mod11
            
            # Casos especiales según documentación SRI
            if digito_verificador == 11:
                return 0
            elif digito_verificador == 10:
                return 1
            else:
                return digito_verificador
                
        except Exception as e:
            raise Exception(f"Error calculando módulo 11: {str(e)}")
    
    def validar_clave_acceso(self, clave_acceso):
        """
        Valida una clave de acceso existente
        """
        try:
            if len(clave_acceso) != 49:
                return False, f"La clave de acceso debe tener 49 dígitos (actual: {len(clave_acceso)})"
            
            if not clave_acceso.isdigit():
                return False, "La clave de acceso debe contener solo números"
            
            # Extraer los primeros 48 dígitos para calcular el verificador
            primeros_48 = clave_acceso[:48]
            digito_verificador_calculado = self.calcular_modulo11(primeros_48)
            digito_verificador_actual = int(clave_acceso[48])
            
            if digito_verificador_calculado != digito_verificador_actual:
                return False, f"Dígito verificador incorrecto. Calculado: {digito_verificador_calculado}, Actual: {digito_verificador_actual}"
            
            return True, "Clave de acceso válida"
            
        except Exception as e:
            return False, f"Error validando clave: {str(e)}"
    
    def generar_clave_acceso(self, fecha_emision, tipo_comprobante, ruc_emisor, 
                           ambiente, establecimiento, punto_emision, secuencial, 
                           codigo_numerico=None, tipo_emision='1'):
        """
        Genera una nueva clave de acceso válida
        
        Args:
            fecha_emision: datetime.date o str en formato DD/MM/AAAA
            tipo_comprobante: código de 2 dígitos (01, 04, 05, etc.)
            ruc_emisor: RUC del emisor (13 dígitos)
            ambiente: '1' (pruebas) o '2' (producción)
            establecimiento: código de establecimiento (3 dígitos)
            punto_emision: código de punto de emisión (3 dígitos)
            secuencial: número secuencial (9 dígitos)
            codigo_numerico: código numérico de 8 dígitos (opcional)
            tipo_emision: '1' (normal)
        """
        try:
            # Validaciones básicas
            if len(ruc_emisor) != 13:
                raise ValueError("El RUC debe tener 13 dígitos")
            
            if len(establecimiento) != 3:
                raise ValueError("El establecimiento debe tener 3 dígitos")
            
            if len(punto_emision) != 3:
                raise ValueError("El punto de emisión debe tener 3 dígitos")
            
            if len(secuencial) != 9:
                raise ValueError("El secuencial debe tener 9 dígitos")
            
            # Formatear fecha
            if isinstance(fecha_emision, str):
                # Convertir de DD/MM/AAAA a DDMMAAAA
                fecha_obj = datetime.datetime.strptime(fecha_emision, '%d/%m/%Y')
                fecha_str = fecha_obj.strftime('%d%m%Y')
            else:
                fecha_str = fecha_emision.strftime('%d%m%Y')
            
            # Generar código numérico si no se proporciona
            if codigo_numerico is None:
                codigo_numerico = str(random.randint(0, 99999999)).zfill(8)
            elif len(codigo_numerico) != 8:
                raise ValueError("El código numérico debe tener 8 dígitos")
            
            # Construir los primeros 48 dígitos
            serie = establecimiento + punto_emision
            
            componentes = [
                fecha_str,                    # 8 dígitos (DDMMAAAA)
                tipo_comprobante,            # 2 dígitos  
                ruc_emisor,                  # 13 dígitos
                ambiente,                    # 1 dígito
                serie,                       # 6 dígitos
                secuencial,                  # 9 dígitos
                codigo_numerico,             # 8 dígitos
                tipo_emision                # 1 dígito
            ]
            
            primeros_48 = ''.join(componentes)
            
            if len(primeros_48) != 48:
                raise ValueError(f"Los primeros 48 dígitos deben tener longitud 48, actual: {len(primeros_48)}")
            
            # Calcular dígito verificador
            digito_verificador = self.calcular_modulo11(primeros_48)
            
            # Clave de acceso completa (49 dígitos)
            clave_acceso = primeros_48 + str(digito_verificador)
            
            # Validar la clave generada
            es_valida, mensaje = self.validar_clave_acceso(clave_acceso)
            if not es_valida:
                raise ValueError(f"Clave generada no válida: {mensaje}")
            
            print(f"✅ Clave de acceso generada: {clave_acceso}")
            return clave_acceso
            
        except Exception as e:
            raise Exception(f"Error generando clave de acceso: {str(e)}")
    
    def extraer_informacion_clave(self, clave_acceso):
        """
        Extrae la información de una clave de acceso
        """
        try:
            if len(clave_acceso) != 49:
                raise ValueError("Clave de acceso debe tener 49 dígitos")
            
            return {
                'fecha_emision': f"{clave_acceso[0:2]}/{clave_acceso[2:4]}/{clave_acceso[4:8]}",
                'tipo_comprobante': clave_acceso[8:10],
                'ruc_emisor': clave_acceso[10:23],
                'ambiente': 'PRUEBAS' if clave_acceso[23] == '1' else 'PRODUCCIÓN',
                'establecimiento': clave_acceso[24:27],
                'punto_emision': clave_acceso[27:30],
                'secuencial': clave_acceso[30:39],
                'codigo_numerico': clave_acceso[39:47],
                'tipo_emision': clave_acceso[47],
                'digito_verificador': clave_acceso[48]
            }
        except Exception as e:
            raise Exception(f"Error extrayendo información: {str(e)}")

    def corregir_clave_acceso(self, clave_invalida):
        """
        Corrige una clave de acceso inválida
        """
        try:
            if len(clave_invalida) != 49:
                raise ValueError(f"Clave debe tener 49 dígitos (actual: {len(clave_invalida)})")
            
            primeros_48 = clave_invalida[:48]
            nuevo_digito = self.calcular_modulo11(primeros_48)
            clave_corregida = primeros_48 + str(nuevo_digito)
            
            es_valida, mensaje = self.validar_clave_acceso(clave_corregida)
            if not es_valida:
                raise ValueError(f"Clave corregida tampoco es válida: {mensaje}")
            
            return clave_corregida
            
        except Exception as e:
            raise Exception(f"Error corrigiendo clave: {str(e)}")

# =============================================================================
# 2. FIRMA XAdES COMPLETA PARA SRI ECUADOR
# =============================================================================

class FirmaXadesSRI:
    def __init__(self, p12_path, p12_password):
        self.p12_path = p12_path
        self.p12_password = p12_password
        self._cargar_certificado()
    
    def _cargar_certificado(self):
        """Carga el certificado desde archivo .p12"""
        try:
            with open(self.p12_path, "rb") as p12_file:
                p12_data = p12_file.read()
            
            private_key, certificate, additional_certs = pkcs12.load_key_and_certificates(
                p12_data, 
                self.p12_password.encode() if self.p12_password else None
            )
            
            if private_key is None or certificate is None:
                raise Exception("No se pudo cargar clave privada o certificado")
            
            self.private_key = private_key
            self.certificate = certificate
            self.cert_der = self.certificate.public_bytes(serialization.Encoding.DER)
            
            print("✅ Certificado cargado correctamente")
            print(f"📜 Serial: {self.certificate.serial_number}")
            print(f"👤 Emisor: {self.certificate.issuer.rfc4514_string()}")
            
        except Exception as e:
            raise Exception(f"Error cargando certificado: {str(e)}")
    
    def firmar_xades_ecuador(self, xml_path, output_path=None):
        """
        Implementación COMPLETA para SRI Ecuador - XAdES
        """
        try:
            # Namespaces
            NS_DS = "http://www.w3.org/2000/09/xmldsig#"
            NS_XADES = "http://uri.etsi.org/01903/v1.3.2#"
            
            # Cargar XML original
            with open(xml_path, 'rb') as f:
                xml_original = f.read()
            
            print("📁 Procesando XML para firma XAdES Ecuador...")
            
            # Parsear XML manteniendo formato
            parser = safe_xml_parser(remove_blank_text=False, strip_cdata=False)
            root = etree.fromstring(xml_original, parser=parser)
            
            # CORRECCIÓN: Usar 'id' en minúscula
            root.set('id', 'comprobante')
            
            # ===== CREAR ESTRUCTURA DE FIRMA =====
            signature_id = f"Signature-{uuid.uuid4()}"
            signature = etree.Element(f"{{{NS_DS}}}Signature", Id=signature_id)
            
            # 1. SignedInfo
            signed_info = etree.SubElement(signature, f"{{{NS_DS}}}SignedInfo")
            
            # Canonicalization Method
            etree.SubElement(signed_info, f"{{{NS_DS}}}CanonicalizationMethod", 
                           Algorithm="http://www.w3.org/TR/2001/REC-xml-c14n-20010315")
            
            # Signature Method
            etree.SubElement(signed_info, f"{{{NS_DS}}}SignatureMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256")
            
            # Reference 1: Comprobante
            ref_id = f"{signature_id}-ref0"
            reference1 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", URI="#comprobante", Id=ref_id)
            transforms1 = etree.SubElement(reference1, f"{{{NS_DS}}}Transforms")
            etree.SubElement(transforms1, f"{{{NS_DS}}}Transform", 
                           Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature")
            
            etree.SubElement(reference1, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            # Calcular digest del comprobante (sin firma)
            temp_root = etree.fromstring(xml_original, parser=parser)
            temp_root.set('id', 'comprobante')
            for elem in temp_root.xpath("//ds:Signature", namespaces={'ds': NS_DS}):
                elem.getparent().remove(elem)
            
            comprobante_c14n = etree.tostring(temp_root, method="c14n", with_comments=False)
            digest_comprobante = base64.b64encode(hashlib.sha256(comprobante_c14n).digest()).decode()
            etree.SubElement(reference1, f"{{{NS_DS}}}DigestValue").text = digest_comprobante
            
            print(f"🔐 Digest comprobante: {digest_comprobante}")
            
            # Reference 2: KeyInfo
            key_info_id = f"KeyInfo-{signature_id}"
            reference2 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", URI=f"#{key_info_id}")
            etree.SubElement(reference2, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            # Crear KeyInfo temporal para calcular su digest
            key_info_temp = etree.Element(f"{{{NS_DS}}}KeyInfo", Id=key_info_id)
            x509_data_temp = etree.SubElement(key_info_temp, f"{{{NS_DS}}}X509Data")
            etree.SubElement(x509_data_temp, f"{{{NS_DS}}}X509Certificate").text = \
                base64.b64encode(self.cert_der).decode()
            
            # Calcular digest del KeyInfo
            key_info_c14n = etree.tostring(key_info_temp, method="c14n", with_comments=False)
            digest_key_info = base64.b64encode(hashlib.sha256(key_info_c14n).digest()).decode()
            etree.SubElement(reference2, f"{{{NS_DS}}}DigestValue").text = digest_key_info
            
            print(f"🔐 Digest KeyInfo: {digest_key_info}")
            
            # Reference 3: SignedProperties (XAdES)
            signed_props_id = f"{signature_id}-signedprops"
            reference3 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", 
                                        URI=f"#{signed_props_id}", 
                                        Type="http://uri.etsi.org/01903#SignedProperties")
            etree.SubElement(reference3, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            # Calcular y firmar SignedInfo (sin el DigestValue de SignedProperties todavía)
            signed_info_temp = etree.tostring(signed_info, method="c14n", with_comments=False)
            signature_value = self.private_key.sign(
                signed_info_temp,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
            
            # 2. Signature Value
            sig_value_id = f"{signature_id}-sigvalue"
            etree.SubElement(signature, f"{{{NS_DS}}}SignatureValue", Id=sig_value_id).text = \
                base64.b64encode(signature_value).decode()
            
            # 3. Key Info (real)
            key_info = etree.SubElement(signature, f"{{{NS_DS}}}KeyInfo", Id=key_info_id)
            x509_data = etree.SubElement(key_info, f"{{{NS_DS}}}X509Data")
            etree.SubElement(x509_data, f"{{{NS_DS}}}X509Certificate").text = \
                base64.b64encode(self.cert_der).decode()
            
            # 4. Object con Qualifying Properties (XAdES)
            object_elem = etree.SubElement(signature, f"{{{NS_DS}}}Object")
            qualifying_props = etree.SubElement(object_elem, f"{{{NS_XADES}}}QualifyingProperties")
            qualifying_props.set("Target", f"#{signature_id}")
            
            signed_props = etree.SubElement(qualifying_props, f"{{{NS_XADES}}}SignedProperties")
            signed_props.set("Id", signed_props_id)
            
            # Signed Signature Properties
            signed_sig_props = etree.SubElement(signed_props, f"{{{NS_XADES}}}SignedSignatureProperties")
            
            # Signing Time
            signing_time = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SigningTime")
            now = datetime.datetime.now().astimezone()
            tz_offset = now.strftime("%z")
            tz_formatted = f"{tz_offset[:-2]}:{tz_offset[-2:]}"
            signing_time.text = now.strftime("%Y-%m-%dT%H:%M:%S") + tz_formatted
            
            # Signing Certificate
            signing_cert = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SigningCertificate")
            cert_elem = etree.SubElement(signing_cert, f"{{{NS_XADES}}}Cert")
            
            # Cert Digest
            cert_digest = etree.SubElement(cert_elem, f"{{{NS_XADES}}}CertDigest")
            etree.SubElement(cert_digest, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            
            # Calcular digest del certificado
            cert_digest_value = base64.b64encode(hashlib.sha256(self.cert_der).digest()).decode()
            etree.SubElement(cert_digest, f"{{{NS_DS}}}DigestValue").text = cert_digest_value
            
            # Issuer Serial
            issuer_serial = etree.SubElement(cert_elem, f"{{{NS_XADES}}}IssuerSerial")
            etree.SubElement(issuer_serial, f"{{{NS_DS}}}X509IssuerName").text = \
                self.certificate.issuer.rfc4514_string()
            etree.SubElement(issuer_serial, f"{{{NS_DS}}}X509SerialNumber").text = \
                str(self.certificate.serial_number)
            
            # Signature Policy Identifier (Estructura completa para SRI)
            sig_policy_id = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SignaturePolicyIdentifier")
            sig_policy = etree.SubElement(sig_policy_id, f"{{{NS_XADES}}}SignaturePolicyId")
            
            # SigPolicyId
            sig_policy_id_elem = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyId")
            identifier = etree.SubElement(sig_policy_id_elem, f"{{{NS_XADES}}}Identifier")
            identifier.text = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            
            # SigPolicyHash - REQUERIDO por el SRI
            sig_policy_hash = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyHash")
            digest_method = etree.SubElement(sig_policy_hash, f"{{{NS_DS}}}DigestMethod")
            digest_method.set("Algorithm", "http://www.w3.org/2001/04/xmlenc#sha256")
            
            # Calcular hash de la política de firma
            policy_content = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            policy_hash = hashlib.sha256(policy_content.encode()).digest()
            policy_hash_b64 = base64.b64encode(policy_hash).decode()
            
            digest_value = etree.SubElement(sig_policy_hash, f"{{{NS_DS}}}DigestValue")
            digest_value.text = policy_hash_b64
            
            # SigPolicyQualifiers
            sig_policy_qualifiers = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyQualifiers")
            sig_policy_qualifier = etree.SubElement(sig_policy_qualifiers, f"{{{NS_XADES}}}SigPolicyQualifier")
            sp_uri = etree.SubElement(sig_policy_qualifier, f"{{{NS_XADES}}}SPURI")
            sp_uri.text = "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            
            # Signed Data Object Properties
            signed_data_props = etree.SubElement(signed_props, f"{{{NS_XADES}}}SignedDataObjectProperties")
            data_obj_format = etree.SubElement(signed_data_props, f"{{{NS_XADES}}}DataObjectFormat")
            data_obj_format.set("ObjectReference", f"#{ref_id}")
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}MimeType").text = "text/xml"
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}Encoding").text = "UTF-8"
            
            # Calcular digest de SignedProperties después de crearlo
            signed_props_c14n = etree.tostring(signed_props, method="c14n", with_comments=False)
            digest_signed_props = base64.b64encode(hashlib.sha256(signed_props_c14n).digest()).decode()
            
            # Actualizar el DigestValue de la referencia a SignedProperties
            reference3_digest = reference3.find(f"{{{NS_DS}}}DigestValue")
            if reference3_digest is not None:
                reference3_digest.text = digest_signed_props
            else:
                etree.SubElement(reference3, f"{{{NS_DS}}}DigestValue").text = digest_signed_props
            
            print(f"🔐 Digest SignedProperties: {digest_signed_props}")
            
            # Recalcular la firma porque cambió el SignedInfo
            signed_info_final = etree.tostring(signed_info, method="c14n", with_comments=False)
            signature_value_final = self.private_key.sign(
                signed_info_final,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
            
            # Actualizar SignatureValue con la firma recalculada
            sig_value_elem = signature.find(f"{{{NS_DS}}}SignatureValue")
            if sig_value_elem is not None:
                sig_value_elem.text = base64.b64encode(signature_value_final).decode()
            
            # Insertar la firma al FINAL del documento
            root.append(signature)
            
            # Generar XML final
            xml_final = etree.tostring(
                root, 
                encoding='UTF-8',
                xml_declaration=True,
                pretty_print=False
            ).decode('utf-8')
            
            # Asegurar formato de declaración XML
            xml_final = xml_final.replace("<?xml version='1.0' encoding='UTF-8'?>", 
                                        '<?xml version="1.0" encoding="UTF-8"?>')
            
            # Guardar archivo si se especifica output_path
            if output_path:
                directory = os.path.dirname(output_path)
                if directory and not os.path.exists(directory):
                    os.makedirs(directory, exist_ok=True)
                
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(xml_final)
                print(f"✅ XML firmado guardado: {output_path}")
            
            return xml_final
            
        except Exception as e:
            raise Exception(f"Error en firma XAdES Ecuador: {str(e)}")

# =============================================================================
# 3. CLIENTE SRI COMPLETO CON CLAVE CORREGIDA
# =============================================================================

class SRICompleto:
    def __init__(self, ambiente="1"):
        """
        Inicializa el cliente SRI
        Args:
            ambiente: "1" = Pruebas, "2" = Producción
        """
        self.ambiente = ambiente
        self.generador_clave = GeneradorClaveAcceso()
        self.setup_urls()
        
    def setup_urls(self):
        """Configura las URLs según el ambiente"""
        if self.ambiente == "1":
            self.url_recepcion = "https://celcer.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline?wsdl"
            self.url_autorizacion = "https://celcer.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?wsdl"
            print("🌐 Ambiente: PRUEBAS (Celcer)")
        else:
            self.url_recepcion = "https://cel.sri.gob.ec/comprobantes-electronicos-ws/RecepcionComprobantesOffline?wsdl"
            self.url_autorizacion = "https://cel.sri.gob.ec/comprobantes-electronicos-ws/AutorizacionComprobantesOffline?wsdl"
            print("🌐 Ambiente: PRODUCCIÓN")
    
    def verificar_y_corregir_xml(self, xml_path):
        """
        Verifica y corrige la clave de acceso en el XML antes de firmar
        """
        try:
            print("🔍 Verificando clave de acceso en XML...")
            
            with open(xml_path, 'r', encoding='utf-8') as f:
                contenido = f.read()
            
            # Extraer clave de acceso actual
            match = re.search(r'<claveAcceso>(\d+)</claveAcceso>', contenido)
            if not match:
                raise ValueError("No se encontró la clave de acceso en el XML")
            
            clave_actual = match.group(1)
            print(f"📋 Clave de acceso actual: {clave_actual}")
            
            # Validar clave
            es_valida, mensaje = self.generador_clave.validar_clave_acceso(clave_actual)
            
            if es_valida:
                print("✅ Clave de acceso válida")
                return True, contenido, clave_actual
            else:
                print(f"❌ Clave inválida: {mensaje}")
                
                # Corregir la clave
                clave_corregida = self.generador_clave.corregir_clave_acceso(clave_actual)
                print(f"🔄 Clave corregida: {clave_corregida}")
                
                # Reemplazar en el contenido
                contenido_corregido = contenido.replace(clave_actual, clave_corregida)
                
                # Guardar XML corregido
                nuevo_archivo = xml_path.replace('.xml', '_corregido.xml')
                with open(nuevo_archivo, 'w', encoding='utf-8') as f:
                    f.write(contenido_corregido)
                
                print(f"✅ XML corregido guardado: {nuevo_archivo}")
                return True, contenido_corregido, clave_corregida
                
        except Exception as e:
            print(f"❌ Error verificando XML: {str(e)}")
            return False, None, None
    
    def proceso_autorizacion_completo(self, xml_firmado_path):
        """
        Proceso completo: Envío + Consulta de autorización
        """
        print("🚀 PROCESO COMPLETO SRI - AUTORIZACIÓN")
        print("=" * 50)
        
        try:
            # 1. Validar archivo
            if not self._validar_archivo_xml(xml_firmado_path):
                return None
            
            # 2. Extraer clave de acceso
            clave_acceso = self._extraer_clave_acceso(xml_firmado_path)
            if not clave_acceso:
                print("❌ No se pudo extraer la clave de acceso")
                return None
            
            print(f"🔑 Clave de acceso: {clave_acceso}")
            
            # 3. Validar estructura de firma
            if not self._validar_estructura_firma(xml_firmado_path):
                print("⚠️  Advertencia: Posibles problemas en la estructura de firma")
            
            # 4. Enviar a recepción
            print("\n📤 ENVIANDO A RECEPCIÓN SRI...")
            resultado_recepcion = self._enviar_recepcion(xml_firmado_path)
            
            if not resultado_recepcion:
                print("❌ No se recibió respuesta del SRI")
                return None
            
            estado_recepcion = resultado_recepcion.get('estado')
            print(f"📊 Estado recepción: {estado_recepcion}")
            
            if estado_recepcion != 'RECIBIDA':
                print("❌ Error en recepción - Estado no es RECIBIDA")
                if resultado_recepcion.get('mensajes'):
                    print("📝 Mensajes de error:")
                    for mensaje in resultado_recepcion.get('mensajes', []):
                        print(f"   - {mensaje}")
                return None
            
            print("✅ COMPROBANTE RECIBIDO POR EL SRI")
            
            # 5. Consultar autorización (con reintentos)
            print("\n🔍 CONSULTANDO AUTORIZACIÓN...")
            resultado_autorizacion = self._consultar_autorizacion_con_reintentos(clave_acceso)
            
            # 6. Guardar resultado
            if resultado_autorizacion:
                self._guardar_resultado_autorizacion(resultado_autorizacion, xml_firmado_path)
            
            return resultado_autorizacion
            
        except Exception as e:
            print(f"❌ Error en proceso completo: {str(e)}")
            import traceback
            traceback.print_exc()
            return None
    
    def _validar_archivo_xml(self, xml_path):
        """Valida que el archivo XML exista y sea válido"""
        if not os.path.exists(xml_path):
            print(f"❌ Archivo no encontrado: {xml_path}")
            return False
        
        try:
            with open(xml_path, 'rb') as f:
                contenido = f.read()
            
            # Intentar parsear el XML
            etree.fromstring(contenido, parser=safe_xml_parser())
            print("✅ Archivo XML válido")
            return True
            
        except Exception as e:
            print(f"❌ Archivo XML inválido: {str(e)}")
            return False
    
    def _validar_estructura_firma(self, xml_path):
        """Valida la estructura básica de la firma XAdES"""
        try:
            with open(xml_path, 'rb') as f:
                xml_content = f.read()
            
            root = etree.fromstring(xml_content, parser=safe_xml_parser())
            
            namespaces = {
                'ds': 'http://www.w3.org/2000/09/xmldsig#',
                'xades': 'http://uri.etsi.org/01903/v1.3.2#'
            }
            
            # Verificar elemento Signature
            signature = root.find('ds:Signature', namespaces)
            if signature is None:
                print("❌ No se encontró elemento Signature")
                return False
            
            # Verificar elementos requeridos
            elementos_requeridos = [
                'ds:SignedInfo',
                'ds:SignatureValue', 
                'ds:KeyInfo'
            ]
            
            for elem in elementos_requeridos:
                if signature.find(elem, namespaces) is None:
                    print(f"❌ Falta elemento: {elem}")
                    return False
            
            # Verificar certificado
            key_info = signature.find('ds:KeyInfo', namespaces)
            x509_cert = key_info.find('.//ds:X509Certificate', namespaces)
            if x509_cert is None:
                print("❌ No se encontró certificado X509")
                return False
            
            print("✅ Estructura de firma XAdES válida")
            return True
            
        except Exception as e:
            print(f"❌ Error validando firma: {str(e)}")
            return False
    
    def _extraer_clave_acceso(self, xml_path):
        """Extrae la clave de acceso del XML usando lxml"""
        try:
            with open(xml_path, 'rb') as f:
                xml_content = f.read()
            
            root = etree.fromstring(xml_content, parser=safe_xml_parser())
            
            # Buscar infoTributaria
            info_trib = root.find('.//{*}infoTributaria')
            if info_trib is not None:
                clave_acceso = info_trib.find('{*}claveAcceso')
                if clave_acceso is not None and clave_acceso.text:
                    return clave_acceso.text.strip()
            
            # Buscar sin namespace
            info_trib = root.find('.//infoTributaria')
            if info_trib is not None:
                clave_acceso = info_trib.find('claveAcceso')
                if clave_acceso is not None and clave_acceso.text:
                    return clave_acceso.text.strip()
            
            return None
            
        except Exception as e:
            print(f"❌ Error extrayendo clave: {str(e)}")
            return None
    
    def _enviar_recepcion(self, xml_firmado_path):
        """Envía el comprobante al SRI"""
        try:
            with open(xml_firmado_path, 'rb') as f:
                xml_content = f.read()
            
            # Verificar que el XML no esté vacío
            if len(xml_content) == 0:
                print("❌ El archivo XML está vacío")
                return None
            
            xml_base64 = base64.b64encode(xml_content).decode('utf-8')
            
            soap_request = f'''<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="http://ec.gob.sri.ws.recepcion">
   <soapenv:Header/>
   <soapenv:Body>
      <ec:validarComprobante>
         <xml>{xml_base64}</xml>
      </ec:validarComprobante>
   </soapenv:Body>
</soapenv:Envelope>'''
            
            headers = {
                'Content-Type': 'text/xml; charset=utf-8',
                'SOAPAction': '',
                'User-Agent': 'Mozilla/5.0'
            }
            
            print(f"🌐 Enviando a: {self.url_recepcion}")
            print(f"📦 Tamaño XML: {len(xml_content)} bytes")
            
            response = requests.post(
                self.url_recepcion, 
                data=soap_request, 
                headers=headers, 
                timeout=60, 
                verify=True
            )
            
            print(f"📡 Respuesta HTTP: {response.status_code}")
            
            if response.status_code == 200:
                # Guardar respuesta para debug
                timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
                with open(f'respuesta_recepcion_{timestamp}.xml', 'w', encoding='utf-8') as f:
                    f.write(response.text)
                print(f"✅ Respuesta guardada en: respuesta_recepcion_{timestamp}.xml")
                return self._procesar_respuesta_recepcion(response.text)
            else:
                print(f"❌ Error HTTP: {response.status_code}")
                print(f"📄 Respuesta: {response.text[:500]}...")
                return None
                
        except requests.exceptions.Timeout:
            print("❌ Timeout: El SRI no respondió en el tiempo esperado")
            return None
        except requests.exceptions.ConnectionError:
            print("❌ Error de conexión: No se pudo conectar al SRI")
            return None
        except Exception as e:
            print(f"❌ Error en envío: {str(e)}")
            return None
    
    def _procesar_respuesta_recepcion(self, soap_response):
        """Procesa respuesta de recepción"""
        print("🔍 Procesando respuesta de recepción...")
        
        try:
            # Parsear la respuesta SOAP
            root = ET.fromstring(soap_response)
            
            # Namespaces para recepción
            namespaces = {
                'soap': 'http://schemas.xmlsoap.org/soap/envelope/',
                'ns2': 'http://ec.gob.sri.ws.recepcion'
            }
            
            estado = None
            mensajes = []
            
            # Buscar estado en diferentes ubicaciones
            xpaths_estado = [
                './/ns2:estado',
                './/estado',
                './/return/estado',
                './/validarComprobanteResponse/estado'
            ]
            
            for xpath in xpaths_estado:
                try:
                    elemento = root.find(xpath, namespaces)
                    if elemento is not None and elemento.text:
                        estado = elemento.text
                        print(f"✅ Estado encontrado: {estado}")
                        break
                except Exception:
                    continue
            
            # Buscar mensajes
            xpaths_mensajes = [
                './/ns2:mensajes/ns2:mensaje',
                './/mensajes/mensaje'
            ]
            
            for xpath in xpaths_mensajes:
                try:
                    mensajes_elems = root.findall(xpath, namespaces)
                    for mensaje in mensajes_elems:
                        identificador = mensaje.find('ns2:identificador', namespaces)
                        if identificador is None:
                            identificador = mensaje.find('identificador')
                        
                        mensaje_texto = mensaje.find('ns2:mensaje', namespaces)
                        if mensaje_texto is None:
                            mensaje_texto = mensaje.find('mensaje')
                        
                        info_adicional = mensaje.find('ns2:informacionAdicional', namespaces)
                        if info_adicional is None:
                            info_adicional = mensaje.find('informacionAdicional')
                        
                        if identificador is not None and mensaje_texto is not None:
                            msg_info = f"[{identificador.text}] {mensaje_texto.text}"
                            if info_adicional is not None and info_adicional.text:
                                msg_info += f" - {info_adicional.text}"
                            mensajes.append(msg_info)
                except Exception:
                    continue
            
            return {
                'estado': estado,
                'mensajes': mensajes
            }
            
        except Exception as e:
            print(f"❌ Error procesando respuesta: {str(e)}")
            return {'estado': None, 'mensajes': []}
    
    def _consultar_autorizacion_con_reintentos(self, clave_acceso, max_intentos=12, espera=10):
        """
        Consulta la autorización con reintentos automáticos
        """
        print(f"🔄 Consultando autorización para: {clave_acceso}")
        print(f"⏰ Configuración: {max_intentos} intentos, {espera}s entre intentos")
        
        for intento in range(1, max_intentos + 1):
            print(f"\n📋 Intento {intento} de {max_intentos}")
            print("-" * 30)
            
            resultado = self._consultar_autorizacion(clave_acceso)
            
            if resultado:
                estado = resultado.get('estado')
                
                if estado == 'AUTORIZADO':
                    print("🎉 ¡COMPROBANTE AUTORIZADO!")
                    self._mostrar_resultado_autorizado(resultado, clave_acceso)
                    return resultado
                    
                elif estado == 'NO AUTORIZADO':
                    print("❌ COMPROBANTE NO AUTORIZADO")
                    self._mostrar_errores(resultado)
                    return resultado
                    
                elif estado == 'EN PROCESO':
                    print("⏳ Comprobante en proceso...")
                    if intento < max_intentos:
                        print(f"⏰ Esperando {espera} segundos...")
                        time.sleep(espera)
                    else:
                        print("⏰ Tiempo de espera agotado")
                        return resultado
                else:
                    print(f"📊 Estado: {estado}")
                    if intento < max_intentos:
                        time.sleep(espera)
            else:
                print("❌ Error en consulta de autorización")
                if intento < max_intentos:
                    time.sleep(espera)
        
        print("⏰ Máximo de intentos alcanzado")
        return None
    
    def _consultar_autorizacion(self, clave_acceso):
        """Consulta individual de autorización"""
        try:
            soap_request = f'''<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="http://ec.gob.sri.ws.autorizacion">
   <soapenv:Header/>
   <soapenv:Body>
      <ec:autorizacionComprobante>
         <claveAccesoComprobante>{clave_acceso}</claveAccesoComprobante>
      </ec:autorizacionComprobante>
   </soapenv:Body>
</soapenv:Envelope>'''
            
            headers = {
                'Content-Type': 'text/xml; charset=utf-8',
                'SOAPAction': ''
            }
            
            print(f"🌐 Consultando autorización en: {self.url_autorizacion}")
            response = requests.post(
                self.url_autorizacion, 
                data=soap_request, 
                headers=headers, 
                timeout=30, 
                verify=True
            )
            
            print(f"📡 Respuesta HTTP: {response.status_code}")
            
            if response.status_code == 200:
                # Guardar respuesta para debug
                timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
                with open(f'respuesta_autorizacion_{timestamp}.xml', 'w', encoding='utf-8') as f:
                    f.write(response.text)
                return self._procesar_respuesta_autorizacion(response.text)
            else:
                print(f"❌ Error HTTP: {response.status_code}")
                return None
                
        except Exception as e:
            print(f"❌ Error en consulta: {str(e)}")
            return None
    
    def _procesar_respuesta_autorizacion(self, soap_response):
        """Procesa respuesta de autorización"""
        try:
            root = ET.fromstring(soap_response)
            
            # Namespaces para autorización
            namespaces = {
                'soap': 'http://schemas.xmlsoap.org/soap/envelope/',
                'ns2': 'http://ec.gob.sri.ws.autorizacion'
            }
            
            # Buscar autorización
            autorizacion = root.find('.//ns2:autorizacion', namespaces)
            if autorizacion is None:
                autorizacion = root.find('.//autorizacion')
            
            if autorizacion is not None:
                estado = autorizacion.find('ns2:estado', namespaces)
                if estado is None:
                    estado = autorizacion.find('estado')
                estado = estado.text if estado is not None else 'DESCONOCIDO'
                
                numero_auth = autorizacion.find('ns2:numeroAutorizacion', namespaces)
                if numero_auth is None:
                    numero_auth = autorizacion.find('numeroAutorizacion')
                numero_auth = numero_auth.text if numero_auth is not None else 'N/A'
                
                fecha_auth = autorizacion.find('ns2:fechaAutorizacion', namespaces)
                if fecha_auth is None:
                    fecha_auth = autorizacion.find('fechaAutorizacion')
                fecha_auth = fecha_auth.text if fecha_auth is not None else 'N/A'
                
                # Procesar mensajes
                mensajes = []
                mensajes_elems = autorizacion.findall('.//ns2:mensajes/ns2:mensaje', namespaces)
                if not mensajes_elems:
                    mensajes_elems = autorizacion.findall('.//mensajes/mensaje')
                
                for msg in mensajes_elems:
                    identificador = msg.find('ns2:identificador', namespaces)
                    if identificador is None:
                        identificador = msg.find('identificador')
                    
                    texto = msg.find('ns2:mensaje', namespaces)
                    if texto is None:
                        texto = msg.find('mensaje')
                    
                    info = msg.find('ns2:informacionAdicional', namespaces)
                    if info is None:
                        info = msg.find('informacionAdicional')
                    
                    if identificador is not None and texto is not None:
                        mensaje = {
                            'identificador': identificador.text,
                            'mensaje': texto.text,
                            'informacion': info.text if info is not None else ''
                        }
                        mensajes.append(mensaje)
                
                return {
                    'estado': estado,
                    'numero_autorizacion': numero_auth,
                    'fecha_autorizacion': fecha_auth,
                    'mensajes': mensajes
                }
            else:
                print("⚠️ No se encontró información de autorización")
                return {'estado': 'NO_ENCONTRADO', 'mensajes': []}
                
        except Exception as e:
            print(f"❌ Error procesando autorización: {str(e)}")
            return None
    
    def _mostrar_resultado_autorizado(self, resultado, clave_acceso):
        """Muestra resultados cuando está autorizado"""
        print("\n" + "="*60)
        print("🎉 ¡AUTORIZACIÓN EXITOSA!")
        print("="*60)
        print(f"📄 Número de Autorización: {resultado['numero_autorizacion']}")
        print(f"📅 Fecha de Autorización: {resultado['fecha_autorizacion']}")
        print(f"🔑 Clave de Acceso: {clave_acceso}")
        print(f"🌍 Ambiente: {'PRUEBAS' if self.ambiente == '1' else 'PRODUCCIÓN'}")
        print("\n✅ Tu factura electrónica es VÁLIDA y está AUTORIZADA por el SRI")
    
    def _mostrar_errores(self, resultado):
        """Muestra errores cuando no está autorizado"""
        print("\n" + "="*60)
        print("❌ AUTORIZACIÓN RECHAZADA")
        print("="*60)
        
        if resultado.get('mensajes'):
            print("📝 Mensajes de error del SRI:")
            for mensaje in resultado['mensajes']:
                print(f"   🏷️  [{mensaje['identificador']}] {mensaje['mensaje']}")
                if mensaje['informacion']:
                    print(f"      📋 {mensaje['informacion']}")
        else:
            print("   No se recibieron mensajes específicos del SRI")
    
    def _guardar_resultado_autorizacion(self, resultado, xml_path):
        """Guarda el resultado de la autorización en un archivo"""
        try:
            timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            archivo_resultado = f"resultado_autorizacion_{timestamp}.txt"
            
            with open(archivo_resultado, 'w', encoding='utf-8') as f:
                f.write("RESULTADO DE AUTORIZACIÓN SRI\n")
                f.write("=" * 50 + "\n")
                f.write(f"Fecha: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}\n")
                f.write(f"Archivo: {xml_path}\n")
                f.write(f"Estado: {resultado['estado']}\n")
                
                if resultado['estado'] == 'AUTORIZADO':
                    f.write(f"Número de Autorización: {resultado['numero_autorizacion']}\n")
                    f.write(f"Fecha de Autorización: {resultado['fecha_autorizacion']}\n")
                    f.write("Resultado: AUTORIZACIÓN EXITOSA\n")
                else:
                    f.write("Resultado: AUTORIZACIÓN RECHAZADA\n")
                    if resultado.get('mensajes'):
                        f.write("\nMensajes de error:\n")
                        for mensaje in resultado['mensajes']:
                            f.write(f"- [{mensaje['identificador']}] {mensaje['mensaje']}\n")
                            if mensaje['informacion']:
                                f.write(f"  {mensaje['informacion']}\n")
            
            print(f"📄 Resultado guardado en: {archivo_resultado}")
            
        except Exception as e:
            print(f"⚠️  No se pudo guardar el resultado: {str(e)}")

# =============================================================================
# 4. FUNCIONES DE VERIFICACIÓN Y CORRECCIÓN
# =============================================================================

def verificar_firma_xades(xml_firmado):
    """
    Verificación COMPLETA de la estructura de firma XAdES
    """
    try:
        parser = safe_xml_parser(remove_blank_text=False)
        root = etree.fromstring(xml_firmado.encode() if isinstance(xml_firmado, str) else xml_firmado, parser=parser)
        
        namespaces = {
            'ds': 'http://www.w3.org/2000/09/xmldsig#',
            'xades': 'http://uri.etsi.org/01903/v1.3.2#'
        }
        
        print("🔍 VERIFICACIÓN COMPLETA DE FIRMA XADES")
        print("=" * 60)
        
        # Verificar elemento raíz
        if root.get('id') != 'comprobante':
            print("❌ Elemento raíz no tiene id='comprobante'")
            return False
        print("✅ Elemento raíz con id='comprobante'")
        
        # Verificar elemento Signature
        signature = root.find('ds:Signature', namespaces)
        if signature is None:
            print("❌ No se encontró elemento Signature")
            return False
        
        print("✅ Elemento Signature presente")
        
        # Verificar elementos requeridos de la firma
        elementos_requeridos = [
            'ds:SignedInfo',
            'ds:SignatureValue', 
            'ds:KeyInfo',
            'ds:Object'
        ]
        
        for elem in elementos_requeridos:
            if signature.find(elem, namespaces) is None:
                print(f"❌ Falta elemento: {elem}")
                return False
            print(f"✅ Elemento presente: {elem}")
        
        # Verificar referencias en SignedInfo (deben ser 3)
        signed_info = signature.find('ds:SignedInfo', namespaces)
        references = signed_info.findall('ds:Reference', namespaces)
        
        if len(references) < 3:
            print(f"❌ No hay suficientes referencias en SignedInfo: {len(references)}")
            return False
        
        print(f"✅ Número de referencias: {len(references)}")
        
        # Verificar que todas las referencias tengan DigestValue
        for i, ref in enumerate(references):
            digest_value = ref.find('ds:DigestValue', namespaces)
            if digest_value is None or not digest_value.text.strip():
                print(f"❌ Referencia {i} no tiene DigestValue")
                return False
            print(f"✅ Referencia {i} tiene DigestValue")
        
        # Verificar referencia a SignedProperties
        ref_signed_props = None
        for ref in references:
            if ref.get('Type') == 'http://uri.etsi.org/01903#SignedProperties':
                ref_signed_props = ref
                break
        
        if ref_signed_props is None:
            print("❌ No se encontró referencia a SignedProperties")
            return False
        
        print("✅ Referencia a SignedProperties presente")
        
        # Verificar elementos XAdES
        qualifying_props = signature.find('.//xades:QualifyingProperties', namespaces)
        if qualifying_props is None:
            print("❌ No se encontró QualifyingProperties")
            return False
        
        signed_props = qualifying_props.find('xades:SignedProperties', namespaces)
        if signed_props is None:
            print("❌ No se encontró SignedProperties")
            return False
        
        # Verificar política de firma
        sig_policy_id = signed_props.find('.//xades:SignaturePolicyIdentifier', namespaces)
        if sig_policy_id is None:
            print("❌ No se encontró SignaturePolicyIdentifier")
            return False
        
        sig_policy_hash = sig_policy_id.find('.//xades:SigPolicyHash', namespaces)
        if sig_policy_hash is None:
            print("❌ No se encontró SigPolicyHash")
            return False
        
        print("✅ Política de firma correctamente estructurada")
        print("🎉 ESTRUCTURA DE FIRMA XADES COMPLETA Y VÁLIDA")
        return True
        
    except Exception as e:
        print(f"❌ Error en verificación: {str(e)}")
        return False

def corregir_problema_actual():
    """
    Corrige el problema específico de la clave de acceso reportado
    """
    print("🔧 CORRIGIENDO PROBLEMA DE CLAVE DE ACCESO")
    print("=" * 60)
    
    # Clave problemática reportada
    clave_problematica = "0711202501175441821600110010010000000495541380712"
    
    generador = GeneradorClaveAcceso()
    es_valida, mensaje = generador.validar_clave_acceso(clave_problematica)
    
    print(f"🔍 Validación clave problemática: {mensaje}")
    
    if not es_valida:
        # Extraer información y generar nueva clave
        info = generador.extraer_informacion_clave(clave_problematica)
        print("\n📋 Información de la clave problemática:")
        for key, value in info.items():
            print(f"   {key}: {value}")
        
        # Corregir la clave
        clave_corregida = generador.corregir_clave_acceso(clave_problematica)
        
        print(f"\n🔄 Clave de acceso CORREGIDA: {clave_corregida}")
        
        # Verificar la nueva clave
        es_valida_nueva, mensaje_nueva = generador.validar_clave_acceso(clave_corregida)
        print(f"✅ Validación nueva clave: {mensaje_nueva}")
        
        return clave_corregida
    else:
        print("✅ La clave actual es válida (no necesita corrección)")
        return clave_problematica

# =============================================================================
# 5. PROCESO COMPLETO CORREGIDO
# =============================================================================

def proceso_completo_corregido(xml_sin_firma, p12_path, p12_password, ambiente="1"):
    """
    Proceso completo CORREGIDO: Verificación + Firma + Autorización
    """
    print("🎯 PROCESO COMPLETO CORREGIDO: FIRMA + AUTORIZACIÓN SRI")
    print("=" * 60)
    
    try:
        # 1. Verificar y corregir XML antes de firmar
        print("1️⃣  VERIFICANDO Y CORRIGIENDO XML...")
        sri = SRICompleto(ambiente=ambiente)
        
        es_valido, contenido, clave = sri.verificar_y_corregir_xml(xml_sin_firma)
        if not es_valido:
            print("❌ No se pudo verificar/corregir el XML")
            return False
        
        # Si se corrigió, usar el archivo corregido
        if '_corregido' in xml_sin_firma:
            xml_a_firmar = xml_sin_firma
        else:
            xml_a_firmar = xml_sin_firma.replace('.xml', '_corregido.xml')
            with open(xml_a_firmar, 'w', encoding='utf-8') as f:
                f.write(contenido)
        
        # 2. Firmar el XML
        print("\n2️⃣  FIRMANDO COMPROBANTE...")
        firmador = FirmaXadesSRI(p12_path, p12_password)
        
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        xml_firmado = f"comprobante_firmado_{timestamp}.xml"
        
        xml_firmado_contenido = firmador.firmar_xades_ecuador(xml_a_firmar, xml_firmado)
        
        if not xml_firmado_contenido:
            print("❌ Error en la firma del comprobante")
            return False
        
        print(f"✅ Comprobante firmado: {xml_firmado}")
        
        # 3. Verificar firma
        print("\n3️⃣  VERIFICANDO FIRMA...")
        if not verificar_firma_xades(xml_firmado_contenido):
            print("❌ La firma no es válida")
            return False
        
        # 4. Autorizar con el SRI
        print("\n4️⃣  AUTORIZANDO CON SRI...")
        resultado = sri.proceso_autorizacion_completo(xml_firmado)
        
        return resultado
        
    except Exception as e:
        print(f"❌ Error en proceso completo: {str(e)}")
        import traceback
        traceback.print_exc()
        return False

def autorizar_comprobante_corregido(xml_firmado_path, ambiente="1"):
    """
    Función simplificada para autorizar un comprobante (versión corregida)
    """
    print("🎯 AUTORIZACIÓN SRI ECUADOR - VERSIÓN CORREGIDA")
    print("=" * 60)
    
    # Verificar que el archivo existe
    if not os.path.exists(xml_firmado_path):
        print(f"❌ Archivo no encontrado: {xml_firmado_path}")
        return None
    
    print(f"📁 Procesando archivo: {xml_firmado_path}")
    
    # Iniciar proceso
    sri = SRICompleto(ambiente=ambiente)
    resultado = sri.proceso_autorizacion_completo(xml_firmado_path)
    
    # Resumen final
    print("\n" + "="*60)
    print("📊 RESUMEN FINAL DEL PROCESO")
    print("="*60)
    
    if resultado:
        estado = resultado.get('estado', 'DESCONOCIDO')
        
        if estado == 'AUTORIZADO':
            print("✅ RESULTADO: COMPROBANTE AUTORIZADO")
            print("🎉 ¡Proceso exitoso! Tu factura es válida.")
            return True
        elif estado == 'NO AUTORIZADO':
            print("❌ RESULTADO: COMPROBANTE NO AUTORIZADO")
            print("🔧 Revisa los mensajes de error y corrige los problemas.")
            return False
        elif estado == 'EN PROCESO':
            print("⏳ RESULTADO: COMPROBANTE EN PROCESO")
            print("💡 El SRI sigue procesando tu comprobante.")
            return None
        else:
            print(f"📄 RESULTADO: {estado}")
            return False
    else:
        print("❌ No se pudo completar el proceso")
        return False
    
    print(f"\n📁 Archivo procesado: {xml_firmado_path}")
    print("🕒 Hora de finalización:", datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"))

# =============================================================================
# 6. EJECUCIÓN PRINCIPAL
# =============================================================================

if __name__ == "__main__":
    # Configurar rutas
    BASE_DIR = os.path.dirname(os.path.abspath(__file__))
    
    xml_sin_firma = os.path.join(BASE_DIR, "factura_sin_firma.xml")
    archivo_p12 = os.path.join(BASE_DIR, "certificado.p12")
    password_p12 = "Edwin123"  # Cambiar por tu password real
    
    print("🎯 SISTEMA COMPLETO FIRMA Y AUTORIZACIÓN SRI ECUADOR - CORREGIDO")
    print("=" * 60)
    print(f"📂 Directorio base: {BASE_DIR}")
    
    # 1. Primero corregir el problema específico reportado
    print("\n" + "="*60)
    print("1. CORRECCIÓN DEL PROBLEMA REPORTADO")
    print("="*60)
    
    nueva_clave_valida = corregir_problema_actual()
    print(f"\n🔑 CLAVE CORREGIDA PARA USAR: {nueva_clave_valida}")
    
    # 2. Verificar que los archivos existan
    if not os.path.exists(xml_sin_firma):
        print(f"❌ Archivo no encontrado: {xml_sin_firma}")
        print("💡 Asegúrate de tener el archivo 'factura_sin_firma.xml' en la misma carpeta")
        exit(1)
    
    if not os.path.exists(archivo_p12):
        print(f"❌ Archivo no encontrado: {archivo_p12}")
        print("💡 Asegúrate de tener el archivo 'certificado.p12' en la misma carpeta")
        exit(1)
    
    # 3. Ejecutar proceso completo corregido
    print("\n" + "="*60)
    print("2. PROCESO COMPLETO DE FIRMA Y AUTORIZACIÓN")
    print("="*60)
    
    resultado = proceso_completo_corregido(
        xml_sin_firma, 
        archivo_p12, 
        password_p12, 
        ambiente="1"  # "1" para pruebas, "2" para producción
    )
    
    # 4. Mostrar resultado final
    print("\n" + "="*60)
    print("🏁 RESULTADO FINAL")
    print("="*60)
    
    if resultado is True:
        print("🎉 ¡PROCESO COMPLETADO EXITOSAMENTE!")
        print("✅ Tu factura electrónica está FIRMADA y AUTORIZADA")
    elif resultado is False:
        print("❌ EL PROCESO NO PUDO COMPLETARSE")
        print("🔧 Revisa los mensajes de error y vuelve a intentar")
    else:
        print("⚠️  El proceso está en estado desconocido")
    
    print(f"\n🕒 Hora de finalización: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    
    # 5. Instrucciones adicionales
    print("\n" + "="*60)
    print("📝 INSTRUCCIONES ADICIONALES")
    print("="*60)
    print("1. Si persisten errores, verifica:")
    print("   - El certificado .p12 es válido y no está expirado")
    print("   - La contraseña del certificado es correcta")
    print("   - El RUC está activo en el SRI")
    print("   - Tienes conexión a internet")
    print("   - Los servicios SRI están disponibles")
    print("\n2. Para producción, cambia ambiente='2'")
    print("3. Usa secuenciales únicos para cada comprobante")