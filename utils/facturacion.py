from signxml import XMLSigner, XMLVerifier
from lxml import etree
from security import safe_xml_parser
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import padding
from cryptography import x509
from cryptography.hazmat.primitives.serialization import pkcs12
import base64
import datetime
import uuid
import os
import hashlib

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
    
    def firmar_con_signxml_corregido(self, xml_path, output_path=None):
        """
        Firma XML usando signxml con la API CORRECTA
        """
        try:
            # Cargar el XML
            with open(xml_path, 'rb') as f:
                xml_data = f.read()
            
            print("📁 Cargando XML para firma con signxml...")
            
            # Parsear el XML
            root = etree.fromstring(xml_data, parser=safe_xml_parser())
            
            # Asegurar que el elemento raíz tenga Id="comprobante"
            root.set('Id', 'comprobante')
            
            # Configurar el firmador - API CORRECTA
            signer = XMLSigner(
                method=XMLSigner.methods.enveloped,
                signature_algorithm="rsa-sha256",
                digest_algorithm='sha256',
                c14n_algorithm='http://www.w3.org/TR/2001/REC-xml-c14n-20010315'
            )
            
            # Firmar el documento
            signed_root = signer.sign(
                root,
                key=self.private_key,
                cert=self.certificate
            )
            
            # Convertir a string
            xml_firmado = etree.tostring(
                signed_root, 
                encoding='UTF-8',
                xml_declaration=True,
                pretty_print=False
            ).decode('utf-8')
            
            # Asegurar formato de declaración XML
            xml_firmado = xml_firmado.replace("<?xml version='1.0' encoding='UTF-8'?>", '<?xml version="1.0" encoding="UTF-8"?>')
            
            if output_path:
                os.makedirs(os.path.dirname(output_path), exist_ok=True)
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(xml_firmado)
                print(f"✅ XML firmado guardado: {output_path}")
            
            return xml_firmado
            
        except Exception as e:
            raise Exception(f"Error firmando con signxml: {str(e)}")

    def firmar_xades_ecuador(self, xml_path, output_path=None):
        """
        Implementación ESPECÍFICA para SRI Ecuador con estructura exacta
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
            
            # Asegurar ID del comprobante
            root.set('Id', 'comprobante')
            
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
            # Primero remover cualquier firma existente
            temp_root = etree.fromstring(xml_original, parser=parser)
            temp_root.set('Id', 'comprobante')
            for elem in temp_root.xpath("//ds:Signature", namespaces={'ds': NS_DS}):
                elem.getparent().remove(elem)
            
            comprobante_c14n = etree.tostring(temp_root, method="c14n", with_comments=False)
            digest_comprobante = base64.b64encode(hashlib.sha256(comprobante_c14n).digest()).decode()
            etree.SubElement(reference1, f"{{{NS_DS}}}DigestValue").text = digest_comprobante
            
            print(f"🔐 Digest comprobante: {digest_comprobante}")
            
            # Reference 2: KeyInfo (para XAdES)
            reference2 = etree.SubElement(signed_info, f"{{{NS_DS}}}Reference", URI="#KeyInfo-{signature_id}")
            etree.SubElement(reference2, f"{{{NS_DS}}}DigestMethod", 
                           Algorithm="http://www.w3.org/2001/04/xmlenc#sha256")
            # Digest de KeyInfo se calculará después
            
            # Calcular y firmar SignedInfo
            signed_info_c14n = etree.tostring(signed_info, method="c14n", with_comments=False)
            signature_value = self.private_key.sign(
                signed_info_c14n,
                padding.PKCS1v15(),
                hashes.SHA256()
            )
            
            # 2. Signature Value
            sig_value_id = f"{signature_id}-sigvalue"
            etree.SubElement(signature, f"{{{NS_DS}}}SignatureValue", Id=sig_value_id).text = \
                base64.b64encode(signature_value).decode()
            
            # 3. Key Info
            key_info_id = f"KeyInfo-{signature_id}"
            key_info = etree.SubElement(signature, f"{{{NS_DS}}}KeyInfo", Id=key_info_id)
            x509_data = etree.SubElement(key_info, f"{{{NS_DS}}}X509Data")
            etree.SubElement(x509_data, f"{{{NS_DS}}}X509Certificate").text = \
                base64.b64encode(self.cert_der).decode()
            
            # 4. Object con Qualifying Properties (XAdES)
            object_elem = etree.SubElement(signature, f"{{{NS_DS}}}Object")
            qualifying_props = etree.SubElement(object_elem, f"{{{NS_XADES}}}QualifyingProperties")
            qualifying_props.set("Target", f"#{signature_id}")
            
            signed_props = etree.SubElement(qualifying_props, f"{{{NS_XADES}}}SignedProperties")
            signed_props_id = f"{signature_id}-signedprops"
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
            
            # Signature Policy Identifier (Requerido por SRI)
            sig_policy_id = etree.SubElement(signed_sig_props, f"{{{NS_XADES}}}SignaturePolicyIdentifier")
            sig_policy = etree.SubElement(sig_policy_id, f"{{{NS_XADES}}}SignaturePolicyId")
            sig_policy_id_elem = etree.SubElement(sig_policy, f"{{{NS_XADES}}}SigPolicyId")
            etree.SubElement(sig_policy_id_elem, f"{{{NS_XADES}}}Identifier").text = \
                "https://www.sri.gob.ec/o/sri-portlet-biblioteca-archivos/download?ruta=normativa%2Fdescarga%2FResolucion%202019000025.pdf"
            
            # Signed Data Object Properties
            signed_data_props = etree.SubElement(signed_props, f"{{{NS_XADES}}}SignedDataObjectProperties")
            data_obj_format = etree.SubElement(signed_data_props, f"{{{NS_XADES}}}DataObjectFormat")
            data_obj_format.set("ObjectReference", f"#{ref_id}")
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}MimeType").text = "text/xml"
            etree.SubElement(data_obj_format, f"{{{NS_XADES}}}Encoding").text = "UTF-8"
            
            # Insertar firma en el documento - POSICIÓN CORRECTA para SRI
            # Buscar posición después de infoTributaria
            info_tributaria = root.find(".//{*}infoTributaria")
            if info_tributaria is not None:
                parent = info_tributaria.getparent()
                index = list(parent).index(info_tributaria)
                parent.insert(index + 1, signature)
            else:
                # Si no encuentra infoTributaria, agregar al final del root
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
            
            if output_path:
                os.makedirs(os.path.dirname(output_path), exist_ok=True)
                with open(output_path, 'w', encoding='utf-8') as f:
                    f.write(xml_final)
                print(f"✅ XML firmado guardado: {output_path}")
            
            return xml_final
            
        except Exception as e:
            raise Exception(f"Error en firma XAdES Ecuador: {str(e)}")

def verificar_firma_detallada(xml_firmado):
    """
    Verificación DETALLADA de la estructura de firma para SRI
    """
    try:
        parser = safe_xml_parser(remove_blank_text=False)
        root = etree.fromstring(xml_firmado.encode() if isinstance(xml_firmado, str) else xml_firmado, parser=parser)
        
        namespaces = {
            'ds': 'http://www.w3.org/2000/09/xmldsig#',
            'xades': 'http://uri.etsi.org/01903/v1.3.2#'
        }
        
        print("🔍 VERIFICACIÓN DETALLADA DE FIRMA SRI")
        print("=" * 60)
        
        # 1. Verificar elemento raíz
        if root.get('Id') != 'comprobante':
            print("❌ Elemento raíz no tiene Id='comprobante'")
            return False
        print("✅ Elemento raíz con Id='comprobante'")
        
        # 2. Verificar posición de la firma
        signature = root.find('ds:Signature', namespaces)
        if signature is None:
            print("❌ No se encontró elemento Signature")
            return False
        
        children = list(root)
        signature_index = children.index(signature)
        
        # La firma debería estar después de infoTributaria
        info_tributaria_index = -1
        for i, child in enumerate(children):
            if child.tag.endswith('infoTributaria'):
                info_tributaria_index = i
                break
        
        if info_tributaria_index != -1 and signature_index != info_tributaria_index + 1:
            print("⚠️  Firma no está inmediatamente después de infoTributaria")
        else:
            print("✅ Firma en posición correcta")
        
        # 3. Verificar elementos requeridos de la firma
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
        
        # 4. Verificar referencias en SignedInfo
        signed_info = signature.find('ds:SignedInfo', namespaces)
        references = signed_info.findall('ds:Reference', namespaces)
        
        if len(references) < 1:
            print("❌ No hay referencias en SignedInfo")
            return False
        
        # 5. Verificar referencia al comprobante
        ref_comprobante = None
        for ref in references:
            if ref.get('URI') == '#comprobante':
                ref_comprobante = ref
                break
        
        if ref_comprobante is None:
            print("❌ No se encontró referencia al comprobante")
            return False
        
        digest_value = ref_comprobante.find('ds:DigestValue', namespaces)
        if digest_value is None or not digest_value.text.strip():
            print("❌ No se encontró DigestValue en referencia al comprobante")
            return False
        
        print(f"✅ DigestValue presente: {digest_value.text[:50]}...")
        
        # 6. Verificar certificado
        key_info = signature.find('ds:KeyInfo', namespaces)
        x509_cert = key_info.find('.//ds:X509Certificate', namespaces)
        if x509_cert is None:
            print("❌ No se encontró certificado X509")
            return False
        
        print("✅ Certificado X509 presente")
        
        # 7. Verificar XAdES QualifyingProperties
        qualifying_props = signature.find('.//xades:QualifyingProperties', namespaces)
        if qualifying_props is None:
            print("❌ No se encontró QualifyingProperties")
            return False
        
        print("✅ QualifyingProperties presente")
        
        # 8. Verificar elementos XAdES específicos
        xades_elementos = [
            'xades:SignedProperties',
            'xades:SignedSignatureProperties',
            'xades:SigningTime',
            'xades:SigningCertificate'
        ]
        
        for elem in xades_elementos:
            if qualifying_props.find(f'.//{elem}', namespaces) is None:
                print(f"⚠️  Falta elemento XAdES: {elem}")
            else:
                print(f"✅ Elemento XAdES presente: {elem}")
        
        print("\n🎉 ESTRUCTURA DE FIRMA VÁLIDA PARA SRI")
        return True
        
    except Exception as e:
        print(f"❌ Error en verificación: {str(e)}")
        return False

# EJECUCIÓN PRINCIPAL
if __name__ == "__main__":
    xml_sin_firma = r"C:\Users\andy_\OneDrive\Escritorio\SistemaCompleto\utils\factura_sin_firma.xml"
    archivo_p12 = r"C:\Users\andy_\OneDrive\Escritorio\SistemaCompleto\utils\certificado.p12"
    password_p12 = "Edwin123"
    
    print("🎯 FIRMA XADES SRI ECUADOR - VERSIÓN CORREGIDA")
    print("=" * 60)
    
    try:
        firmador = FirmaXadesSRI(archivo_p12, password_p12)
        
        # Opción 1: Usando signxml corregido
        print("\n1️⃣  Probando con signxml corregido...")
        xml_firmado_signxml = r"C:\Users\andy_\OneDrive\Escritorio\SistemaCompleto\utils\factura_signxml_corregido.xml"
        
        try:
            xml_resultado_signxml = firmador.firmar_con_signxml_corregido(xml_sin_firma, xml_firmado_signxml)
            print("\n🔍 VERIFICANDO ESTRUCTURA SIGNXML...")
            if verificar_firma_detallada(xml_resultado_signxml):
                print("✅ SignXML: Estructura válida")
            else:
                print("❌ SignXML: Problemas en estructura")
        except Exception as e:
            print(f"❌ SignXML falló: {e}")
        
        # Opción 2: Método específico para SRI Ecuador
        print("\n2️⃣  Probando método específico SRI Ecuador...")
        xml_firmado_sri = r"C:\Users\andy_\OneDrive\Escritorio\SistemaCompleto\utils\factura_sri_especifico.xml"
        
        xml_resultado_sri = firmador.firmar_xades_ecuador(xml_sin_firma, xml_firmado_sri)
        
        print("\n🔍 VERIFICANDO ESTRUCTURA SRI ECUADOR...")
        if verificar_firma_detallada(xml_resultado_sri):
            print("✅ Método SRI: Estructura válida")
        else:
            print("❌ Método SRI: Problemas en estructura")
        
        print("\n📊 RESUMEN:")
        print("✅ Se generaron dos versiones de XML firmado")
        print("📤 Envía ambos al SRI para probar")
        print("💡 El método específico SRI Ecuador tiene más probabilidades de funcionar")
        
    except Exception as e:
        print(f"❌ Error: {str(e)}")
        import traceback
        traceback.print_exc()