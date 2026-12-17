import { Button } from '@react-spectrum/s2/Button';
import { ButtonGroup, Content, Dialog, DialogContainer, Heading } from '@react-spectrum/s2/Dialog';
import { PrivacyNotice } from './PrivacyNotice';

/** Aviso prévio de conexão ao YouTube (chunk próprio: só carregado ao clicar no rádio pela primeira vez). */
export default function RadioConsent({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) {
  return (
    <DialogContainer onDismiss={onCancel}>
      <Dialog>
        <Heading>Ativar o Pokémon Radio?</Heading>
        <Content><PrivacyNotice /></Content>
        <ButtonGroup>
          <Button variant="secondary" onPress={onCancel}>Cancelar</Button>
          <Button variant="accent" onPress={onConfirm}>Entendi, ativar e carregar</Button>
        </ButtonGroup>
      </Dialog>
    </DialogContainer>
  );
}
